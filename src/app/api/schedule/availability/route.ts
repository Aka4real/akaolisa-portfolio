import { NextResponse } from "next/server";
import { computeAvailability } from "@/lib/scheduling/availability";
import {
  buildCalendlyEmbedUrl,
  isCalendlyApiTokenConfigured,
  resolveEffectiveCalendlyUrl,
  syncCalendlyBusyTimes,
} from "@/lib/scheduling/calendly";
import { getScheduleRelayStore } from "@/lib/scheduling/store";
import type { PublicAvailabilityPayload } from "@/lib/scheduling/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const targetDate = url.searchParams.get("date") ?? undefined;
  const rawDays = url.searchParams.get("days");
  const rawDuration = url.searchParams.get("duration");
  const visitorTimezone = url.searchParams.get("tz") ?? undefined;

  // Optionally refresh Calendly busy times (TTL cached for 5m, fails soft)
  if (isCalendlyApiTokenConfigured()) {
    await Promise.race([
      syncCalendlyBusyTimes({ force: false }),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);
  }

  const store = await getScheduleRelayStore();
  const rangeDays = rawDays ? Number.parseInt(rawDays, 10) : undefined;
  const durationMinutes = rawDuration
    ? Number.parseInt(rawDuration, 10)
    : undefined;

  const computed = computeAvailability({
    store,
    targetDate,
    rangeDays: Number.isFinite(rangeDays) ? rangeDays : undefined,
    durationMinutes: Number.isFinite(durationMinutes)
      ? durationMinutes
      : undefined,
    visitorTimezone,
  });

  const calendlyResolved = resolveEffectiveCalendlyUrl(store);

  const payload: PublicAvailabilityPayload = {
    acceptingBookings: store.schedule.acceptingBookings,
    ownerTimezone: store.schedule.timeZone,
    ownerUtcOffset: store.schedule.utcOffsetLabel,
    visitorTimezone: computed.visitorTimezone,
    defaultDurationMinutes: store.schedule.defaultDurationMinutes,
    bufferMinutes: store.schedule.bufferMinutes,
    minNoticeHours: store.schedule.minNoticeHours,
    horizonDays: store.schedule.horizonDays,
    meetingTypes: store.schedule.meetingTypes,
    calendlyUrl: calendlyResolved.url,
    calendlyEmbedUrl: buildCalendlyEmbedUrl(calendlyResolved.url),
    days: computed.days,
    totalOpenSlots: computed.totalOpenSlots,
    nextAvailableSlot: computed.nextAvailableSlot,
    checkedAtIso: new Date().toISOString(),
  };

  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
