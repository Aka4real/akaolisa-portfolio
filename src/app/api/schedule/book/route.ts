import { NextResponse } from "next/server";
import {
  buildPrefilledCalendlyUrl,
  resolveEffectiveCalendlyUrl,
} from "@/lib/scheduling/calendly";
import { notifyOwnerOfRelayOrBooking } from "@/lib/scheduling/notifications";
import {
  checkPublicActionRateLimit,
  createBookingWithRelayAtomic,
  getScheduleRelayStore,
} from "@/lib/scheduling/store";
import type { ConversationSnippetTurn } from "@/lib/scheduling/types";
import { extractClientIp, parseUserAgent } from "@/lib/telemetry/ip";
import {
  isIpBlocked,
  recordTelemetryEvent,
  resolveGeoWithCache,
} from "@/lib/telemetry/store";

export const dynamic = "force-dynamic";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BOOKING_RATE_WINDOW_MS = 60 * 60 * 1000;
const BOOKING_RATE_MAX = 6;

interface BookRequestBody {
  name?: string;
  email?: string;
  company?: string;
  interviewType?: string;
  startIso?: string;
  durationMinutes?: number;
  notes?: string;
  source?: "ai_assistant" | "contact_page";
  visitorTimezone?: string;
  conversationSnippet?: unknown;
  companyWebsite?: string; // honeypot
  visitorId?: string;
  sessionId?: string;
}

function sanitizeSnippet(raw: unknown): ConversationSnippetTurn[] {
  if (!Array.isArray(raw)) return [];
  const out: ConversationSnippetTurn[] = [];
  for (const item of raw.slice(-6)) {
    if (!item || typeof item !== "object") continue;
    const obj = item as { role?: unknown; content?: unknown };
    if (obj.role !== "user" && obj.role !== "assistant") continue;
    if (typeof obj.content !== "string") continue;
    const content = obj.content.trim().slice(0, 600);
    if (content) out.push({ role: obj.role, content });
  }
  return out;
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  const ip = extractClientIp(request.headers);
  const ua = request.headers.get("user-agent") ?? "";

  if (await isIpBlocked(ip)) {
    return NextResponse.json(
      { error: "Unable to accept booking requests from this IP address." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as BookRequestBody;
    const device = parseUserAgent(ua);
    const geo = await resolveGeoWithCache(ip, request.headers);
    const visitorId =
      typeof body.visitorId === "string" && body.visitorId.trim()
        ? body.visitorId.trim().slice(0, 64)
        : `srv_v_${ip.replace(/[^a-zA-Z0-9]/g, "")}`;
    const sessionId =
      typeof body.sessionId === "string" && body.sessionId.trim()
        ? body.sessionId.trim().slice(0, 64)
        : `srv_s_${ip.replace(/[^a-zA-Z0-9]/g, "")}_${Math.floor(Date.now() / 1_800_000)}`;

    // Silent drop for honeypot spam
    if (body.companyWebsite && body.companyWebsite.trim().length > 0) {
      await recordTelemetryEvent({
        timestamp: Date.now(),
        type: "security_event",
        severity: "warn",
        ip,
        visitorId,
        sessionId,
        path: "/api/schedule/book",
        geo,
        device,
        statusCode: 200,
        latencyMs: Date.now() - startedAt,
        label: "Interview booking honeypot spam silently dropped",
        source: "honeypot",
      });
      return NextResponse.json({ ok: true, status: "pending" });
    }

    const name = (body.name ?? "").trim();
    const email = (body.email ?? "").trim();
    const startIso = (body.startIso ?? "").trim();
    const interviewType =
      (body.interviewType ?? "Technical Interview").trim().slice(0, 80) ||
      "Technical Interview";
    const notes = (body.notes ?? "").trim().slice(0, 1500);
    const company = (body.company ?? "").trim().slice(0, 120) || undefined;
    const source =
      body.source === "ai_assistant" ? "ai_assistant" : "contact_page";

    if (name.length < 2) {
      return NextResponse.json(
        { error: "Please enter your name (at least 2 characters)." },
        { status: 400 }
      );
    }
    if (!EMAIL_PATTERN.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }
    if (!startIso || !Number.isFinite(Date.parse(startIso))) {
      return NextResponse.json(
        { error: "Please select a valid available time slot." },
        { status: 400 }
      );
    }

    const rate = checkPublicActionRateLimit(
      `book:${ip}`,
      BOOKING_RATE_MAX,
      BOOKING_RATE_WINDOW_MS
    );
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many booking requests from your network. Please wait ${Math.ceil(
            rate.retryAfterSeconds / 60
          )} minute(s) or email directly.`,
        },
        { status: 429 }
      );
    }

    const durationMinutes =
      typeof body.durationMinutes === "number" &&
      Number.isFinite(body.durationMinutes)
        ? Math.min(90, Math.max(15, Math.round(body.durationMinutes)))
        : undefined;

    const result = await createBookingWithRelayAtomic({
      name,
      email,
      company,
      interviewType,
      startIso,
      durationMinutes,
      notes,
      source,
      visitorTimezone: body.visitorTimezone,
      conversationSnippet: sanitizeSnippet(body.conversationSnippet),
      ip,
      geo,
      sessionId,
      visitorId,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.reason,
          nearestAlternatives: result.nearestAlternatives,
        },
        { status: 409 }
      );
    }

    const store = await getScheduleRelayStore();
    const calendlyBase = resolveEffectiveCalendlyUrl(store).url;
    const prefilledCalendlyUrl = buildPrefilledCalendlyUrl(calendlyBase, {
      name,
      email,
      notes: `${interviewType} (${result.booking.referenceCode})${notes ? ` — ${notes}` : ""}`,
    });

    await Promise.allSettled([
      notifyOwnerOfRelayOrBooking({
        relay: result.relay,
        booking: result.booking,
      }),
      recordTelemetryEvent({
        timestamp: Date.now(),
        type: "interview_requested",
        severity: "success",
        ip,
        visitorId,
        sessionId,
        path: source === "ai_assistant" ? "/api/chat" : "/contact",
        geo,
        device,
        statusCode: 200,
        latencyMs: Date.now() - startedAt,
        label: `Interview hold (${result.booking.referenceCode}) by ${name} for ${result.slot.fullLabelUtcPlus1}`,
        source,
        meta: {
          referenceCode: result.booking.referenceCode,
          interviewType,
          durationMinutes: result.booking.durationMinutes,
          startIso: result.booking.startIso,
        },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      booking: {
        id: result.booking.id,
        referenceCode: result.booking.referenceCode,
        status: result.booking.status,
        name: result.booking.name,
        email: result.booking.email,
        interviewType: result.booking.interviewType,
        startIso: result.booking.startIso,
        endIso: result.booking.endIso,
        durationMinutes: result.booking.durationMinutes,
        slotLabelUtcPlus1: result.slot.fullLabelUtcPlus1,
        slotLabelVisitor: result.slot.fullLabelVisitor,
        visitorTimezone: result.slot.visitorTimezone,
      },
      relayId: result.relay.id,
      prefilledCalendlyUrl,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process interview request payload." },
      { status: 400 }
    );
  }
}
