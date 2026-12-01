import { NextResponse } from "next/server";
import { requireAdminApiAuth } from "@/lib/admin/auth";
import {
  computeAvailability,
  isValidDateString,
  isValidTimeString,
  lagosDateMinutesToUtcMs,
  parseTimeToMinutes,
} from "@/lib/scheduling/availability";
import {
  buildCalendlyEmbedUrl,
  getEnvCalendlyUrl,
  isCalendlyApiTokenConfigured,
  normalizeCalendlyUrl,
  resolveEffectiveCalendlyUrl,
  syncCalendlyBusyTimes,
} from "@/lib/scheduling/calendly";
import {
  isResendConfigured,
  sendVisitorBookingStatusEmail,
  sendVisitorRelayReplyEmail,
} from "@/lib/scheduling/notifications";
import {
  appendRelayReplyLog,
  computeScheduleRelayCounts,
  createManualBookingOrBlock,
  deleteBooking,
  deleteRelayMessage,
  getScheduleRelayStorageStatus,
  getScheduleRelayStore,
  removeDateOverride,
  updateBookingStatus,
  updatePrivateRelayMessage,
  updateScheduleConfig,
  upsertDateOverride,
} from "@/lib/scheduling/store";
import type {
  AdminScheduleRelaySnapshot,
  InterviewBookingStatus,
  PrivateRelayStatus,
  WeeklyDayRule,
} from "@/lib/scheduling/types";
import { recordAdminAudit, resolveGeoWithCache } from "@/lib/telemetry/store";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "X-Robots-Tag": "noindex, nofollow",
};

const VALID_BOOKING_STATUSES = new Set<InterviewBookingStatus>([
  "pending",
  "confirmed",
  "declined",
  "cancelled",
  "completed",
  "manual_block",
]);

const VALID_RELAY_STATUSES = new Set<PrivateRelayStatus>([
  "unread",
  "read",
  "replied",
  "archived",
]);

async function buildAdminScheduleSnapshot(
  forceRemote = false
): Promise<AdminScheduleRelaySnapshot> {
  const [store, storage] = await Promise.all([
    getScheduleRelayStore({ forceRemote }),
    getScheduleRelayStorageStatus(),
  ]);
  const calendlyResolved = resolveEffectiveCalendlyUrl(store);
  const preview = computeAvailability({
    store,
    rangeDays: 7,
    ignoreAcceptingToggle: false,
  });

  const sortedBookings = [...store.bookings].sort(
    (a, b) => Date.parse(b.startIso) - Date.parse(a.startIso)
  );
  const sortedRelays = [...store.relayMessages].sort(
    (a, b) => b.timestamp - a.timestamp
  );

  return {
    generatedAt: Date.now(),
    schedule: store.schedule,
    bookings: sortedBookings,
    relayMessages: sortedRelays,
    calendly: {
      effectiveUrl: calendlyResolved.url,
      embedUrl: buildCalendlyEmbedUrl(calendlyResolved.url),
      urlSource: calendlyResolved.source,
      envUrlConfigured: Boolean(getEnvCalendlyUrl()),
      apiTokenConfigured: isCalendlyApiTokenConfigured(),
      syncState: store.calendlySync,
    },
    resendConfigured: isResendConfigured(),
    storage,
    upcomingPreview: preview.days.slice(0, 7),
    counts: computeScheduleRelayCounts(store, Boolean(calendlyResolved.url)),
  };
}

export async function GET(request: Request) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const forceRemote = url.searchParams.get("fresh") === "1";

  if (isCalendlyApiTokenConfigured()) {
    await Promise.race([
      syncCalendlyBusyTimes({ force: false }),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);
  }

  const snapshot = await buildAdminScheduleSnapshot(forceRemote);
  return NextResponse.json(snapshot, { headers: NO_STORE_HEADERS });
}

interface AdminScheduleActionBody {
  action?: string;
  // update_schedule_config
  acceptingBookings?: boolean;
  defaultDurationMinutes?: number;
  bufferMinutes?: number;
  minNoticeHours?: number;
  horizonDays?: number;
  weeklyRules?: WeeklyDayRule[];
  calendlyUrlOverride?: string | null;
  defaultMeetingLocation?: string | null;
  // date overrides
  date?: string;
  unavailable?: boolean;
  start?: string;
  end?: string;
  note?: string;
  // manual block / booking
  status?: string;
  startIso?: string;
  startTimeLagos?: string;
  durationMinutes?: number;
  title?: string;
  name?: string;
  email?: string;
  notes?: string;
  meetingLink?: string;
  // booking status transition
  bookingId?: string;
  adminNote?: string;
  adminMessage?: string;
  sendEmail?: boolean;
  // relay actions
  relayId?: string;
  replyBody?: string;
}

export async function POST(request: Request) {
  const auth = await requireAdminApiAuth(request);
  if (!auth.ok) return auth.response;

  const ua = (request.headers.get("user-agent") ?? "").slice(0, 220);

  try {
    const body = (await request.json()) as AdminScheduleActionBody;
    const action = (body.action ?? "").trim();

    if (action === "update_schedule_config") {
      let calendlyUrlOverride: string | undefined = undefined;
      if ("calendlyUrlOverride" in body) {
        const raw = (body.calendlyUrlOverride ?? "").trim();
        if (raw.length > 0) {
          const normalized = normalizeCalendlyUrl(raw);
          if (!normalized) {
            return NextResponse.json(
              {
                error:
                  "Please enter a valid HTTPS Calendly scheduling URL (e.g. https://calendly.com/your-handle/30min).",
              },
              { status: 400, headers: NO_STORE_HEADERS }
            );
          }
          calendlyUrlOverride = normalized;
        } else {
          calendlyUrlOverride = "";
        }
      }

      const patch: Parameters<typeof updateScheduleConfig>[0] = {};
      if (typeof body.acceptingBookings === "boolean") {
        patch.acceptingBookings = body.acceptingBookings;
      }
      if (typeof body.defaultDurationMinutes === "number") {
        patch.defaultDurationMinutes = body.defaultDurationMinutes;
      }
      if (typeof body.bufferMinutes === "number") {
        patch.bufferMinutes = body.bufferMinutes;
      }
      if (typeof body.minNoticeHours === "number") {
        patch.minNoticeHours = body.minNoticeHours;
      }
      if (typeof body.horizonDays === "number") {
        patch.horizonDays = body.horizonDays;
      }
      if (Array.isArray(body.weeklyRules)) {
        patch.weeklyRules = body.weeklyRules;
      }
      if ("calendlyUrlOverride" in body) {
        patch.calendlyUrlOverride = calendlyUrlOverride;
      }
      if ("defaultMeetingLocation" in body) {
        patch.defaultMeetingLocation = body.defaultMeetingLocation ?? "";
      }

      const updated = await updateScheduleConfig(patch);

      await recordAdminAudit({
        ip: auth.ip,
        action: "schedule_config_updated",
        status: "success",
        details: `accepting=${updated.acceptingBookings}, slot=${updated.defaultDurationMinutes}m, buffer=${updated.bufferMinutes}m, calendly=${updated.calendlyUrlOverride ? "override_set" : "default"}`,
        userAgent: ua,
      });

      const snapshot = await buildAdminScheduleSnapshot(false);
      return NextResponse.json(
        { ok: true, snapshot },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (action === "upsert_date_override") {
      const date = (body.date ?? "").trim();
      if (!isValidDateString(date)) {
        return NextResponse.json(
          { error: "Please provide a valid date in YYYY-MM-DD format." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const unavailable = Boolean(body.unavailable);
      let start: string | undefined;
      let end: string | undefined;
      if (!unavailable) {
        const s = (body.start ?? "").trim();
        const e = (body.end ?? "").trim();
        const sMin = parseTimeToMinutes(s);
        const eMin = parseTimeToMinutes(e);
        if (
          !isValidTimeString(s) ||
          !isValidTimeString(e) ||
          sMin === null ||
          eMin === null ||
          eMin <= sMin
        ) {
          return NextResponse.json(
            {
              error:
                "Custom hours require valid start & end times (HH:mm) with end after start.",
            },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        start = s;
        end = e;
      }

      await upsertDateOverride({
        date,
        unavailable,
        start,
        end,
        note: body.note,
      });

      await recordAdminAudit({
        ip: auth.ip,
        action: "schedule_date_override_saved",
        status: "success",
        details: `${date} -> ${unavailable ? "BLOCKED" : `${start}-${end} UTC+1`}${body.note ? ` (${body.note.slice(0, 60)})` : ""}`,
        userAgent: ua,
      });

      const snapshot = await buildAdminScheduleSnapshot(false);
      return NextResponse.json(
        { ok: true, snapshot },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (action === "remove_date_override") {
      const date = (body.date ?? "").trim();
      if (!isValidDateString(date)) {
        return NextResponse.json(
          { error: "Invalid override date." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      await removeDateOverride(date);
      await recordAdminAudit({
        ip: auth.ip,
        action: "schedule_date_override_removed",
        status: "success",
        details: `Removed date override for ${date}`,
        userAgent: ua,
      });
      const snapshot = await buildAdminScheduleSnapshot(false);
      return NextResponse.json(
        { ok: true, snapshot },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (action === "add_manual_block") {
      let startIso = (body.startIso ?? "").trim();
      if (!startIso && body.date && body.startTimeLagos) {
        const mins = parseTimeToMinutes(body.startTimeLagos);
        if (!isValidDateString(body.date) || mins === null) {
          return NextResponse.json(
            { error: "Provide a valid date (YYYY-MM-DD) and start time (HH:mm)." },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        startIso = new Date(
          lagosDateMinutesToUtcMs(body.date.trim(), mins)
        ).toISOString();
      }

      if (!startIso || !Number.isFinite(Date.parse(startIso))) {
        return NextResponse.json(
          { error: "Provide a valid start date/time." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const geo = await resolveGeoWithCache(auth.ip, request.headers);
      const status =
        body.status === "confirmed" ? "confirmed" : "manual_block";
      const durationMinutes =
        typeof body.durationMinutes === "number" &&
        Number.isFinite(body.durationMinutes)
          ? body.durationMinutes
          : 60;

      const created = await createManualBookingOrBlock({
        status,
        startIso,
        durationMinutes,
        title: body.title || (status === "manual_block" ? "Busy Block" : "Manual Interview"),
        name: body.name,
        email: body.email,
        notes: body.notes,
        meetingLink: body.meetingLink,
        ip: auth.ip,
        geo,
      });

      await recordAdminAudit({
        ip: auth.ip,
        action: "schedule_manual_entry_added",
        status: "success",
        details: `${created.status} (${created.referenceCode}): ${created.interviewType} @ ${created.startIso} (${created.durationMinutes}m)`,
        userAgent: ua,
      });

      const snapshot = await buildAdminScheduleSnapshot(false);
      return NextResponse.json(
        { ok: true, booking: created, snapshot },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (action === "update_booking_status") {
      const bookingId = (body.bookingId ?? "").trim();
      const nextStatus = (body.status ?? "").trim() as InterviewBookingStatus;
      if (!bookingId || !VALID_BOOKING_STATUSES.has(nextStatus)) {
        return NextResponse.json(
          { error: "Missing valid bookingId or status." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const updated = await updateBookingStatus({
        bookingId,
        status: nextStatus,
        meetingLink: body.meetingLink,
        adminNote: body.adminNote,
      });

      if (!updated) {
        return NextResponse.json(
          { error: "Booking record not found." },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }

      let emailResult: {
        emailSent: boolean;
        mailtoUrl: string;
        subject: string;
        plainBody: string;
      } | null = null;

      if (
        body.sendEmail &&
        updated.email &&
        (nextStatus === "confirmed" || nextStatus === "declined")
      ) {
        const store = await getScheduleRelayStore();
        const calendlyUrl = resolveEffectiveCalendlyUrl(store).url;
        emailResult = await sendVisitorBookingStatusEmail({
          booking: updated,
          action: nextStatus,
          adminMessage: body.adminMessage,
          meetingLink: body.meetingLink ?? updated.meetingLink,
          calendlyUrl,
        });
      }

      await recordAdminAudit({
        ip: auth.ip,
        action: `booking_${nextStatus}`,
        status: "success",
        details: `Booking ${updated.referenceCode} (${updated.name}) -> ${nextStatus}${emailResult ? (emailResult.emailSent ? " (visitor emailed via Resend)" : " (mailto fallback prepared)") : ""}`,
        userAgent: ua,
      });

      const snapshot = await buildAdminScheduleSnapshot(false);
      return NextResponse.json(
        {
          ok: true,
          booking: updated,
          emailResult,
          snapshot,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (action === "update_relay_status") {
      const relayId = (body.relayId ?? "").trim();
      const nextStatus = body.status
        ? ((body.status.trim() as PrivateRelayStatus) || undefined)
        : undefined;
      if (!relayId) {
        return NextResponse.json(
          { error: "Missing relayId." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      if (nextStatus && !VALID_RELAY_STATUSES.has(nextStatus)) {
        return NextResponse.json(
          { error: "Invalid relay status." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const updated = await updatePrivateRelayMessage({
        relayId,
        status: nextStatus,
        adminNote: typeof body.adminNote === "string" ? body.adminNote : undefined,
      });

      if (!updated) {
        return NextResponse.json(
          { error: "Relay message not found." },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }

      await recordAdminAudit({
        ip: auth.ip,
        action: "relay_updated",
        status: "success",
        details: `Relay ${updated.referenceCode} -> status=${updated.status}`,
        userAgent: ua,
      });

      const snapshot = await buildAdminScheduleSnapshot(false);
      return NextResponse.json(
        { ok: true, relay: updated, snapshot },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (action === "reply_to_relay") {
      const relayId = (body.relayId ?? "").trim();
      const replyBody = (body.replyBody ?? "").trim();
      if (!relayId || replyBody.length < 2) {
        return NextResponse.json(
          { error: "Provide a relayId and non-empty reply message." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const store = await getScheduleRelayStore();
      const target = store.relayMessages.find((r) => r.id === relayId);
      if (!target) {
        return NextResponse.json(
          { error: "Relay message not found." },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      }

      const emailResult = await sendVisitorRelayReplyEmail({
        relay: target,
        replyBody,
      });

      const updated = await appendRelayReplyLog({
        relayId,
        body: replyBody,
        delivery: emailResult.emailSent ? "resend" : "mailto_logged",
        sentBy: auth.session.sub,
      });

      await recordAdminAudit({
        ip: auth.ip,
        action: "relay_replied",
        status: "success",
        details: `Replied to ${target.referenceCode} (${target.email}) via ${emailResult.emailSent ? "resend" : "mailto_fallback"}`,
        userAgent: ua,
      });

      const snapshot = await buildAdminScheduleSnapshot(false);
      return NextResponse.json(
        { ok: true, relay: updated, emailResult, snapshot },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (action === "sync_calendly_now") {
      const syncState = await syncCalendlyBusyTimes({ force: true });
      await recordAdminAudit({
        ip: auth.ip,
        action: "calendly_synced",
        status: syncState.lastError ? "error" : "success",
        details: syncState.lastError
          ? `Calendly sync error: ${syncState.lastError}`
          : `Synced ${syncState.busyWindows.length} busy window(s) from Calendly`,
        userAgent: ua,
      });

      const snapshot = await buildAdminScheduleSnapshot(false);
      return NextResponse.json(
        { ok: true, syncState, snapshot },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (action === "delete_booking") {
      const bookingId = (body.bookingId ?? "").trim();
      if (!bookingId) {
        return NextResponse.json(
          { error: "Missing bookingId." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      const deleted = await deleteBooking(bookingId);
      await recordAdminAudit({
        ip: auth.ip,
        action: "booking_deleted",
        status: deleted ? "success" : "error",
        details: `Deleted booking ${bookingId}`,
        userAgent: ua,
      });
      const snapshot = await buildAdminScheduleSnapshot(false);
      return NextResponse.json(
        { ok: deleted, snapshot },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (action === "delete_relay") {
      const relayId = (body.relayId ?? "").trim();
      if (!relayId) {
        return NextResponse.json(
          { error: "Missing relayId." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      const deleted = await deleteRelayMessage(relayId);
      await recordAdminAudit({
        ip: auth.ip,
        action: "relay_deleted",
        status: deleted ? "success" : "error",
        details: `Deleted private relay ${relayId}`,
        userAgent: ua,
      });
      const snapshot = await buildAdminScheduleSnapshot(false);
      return NextResponse.json(
        { ok: deleted, snapshot },
        { headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { error: `Unknown schedule admin action: "${action}"` },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Invalid admin schedule payload." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
}
