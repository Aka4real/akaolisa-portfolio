import { PROFILE } from "@/data/profile";
import type {
  AvailabilityDayGroup,
  AvailabilitySlot,
  DayOfWeekIndex,
  InterviewBooking,
  ScheduleRelayStoreData,
} from "./types";

export const OWNER_TIMEZONE = "Africa/Lagos";
export const OWNER_UTC_OFFSET_MINUTES = 60; // WAT = UTC+1 (no DST)
const MS_PER_MIN = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MIN;
const MS_PER_DAY = 24 * MS_PER_HOUR;

export const DAY_NAMES: Record<DayOfWeekIndex, string> = {
  0: "Sunday",
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
};

const SHORT_DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SHORT_MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidTimeString(raw: string): boolean {
  return TIME_PATTERN.test(raw.trim());
}

export function isValidDateString(raw: string): boolean {
  if (!DATE_PATTERN.test(raw.trim())) return false;
  const [y, m, d] = raw.trim().split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function sanitizeTimeZone(raw?: string | null): string {
  const candidate = (raw ?? "").trim();
  if (!candidate || candidate.length > 64) return OWNER_TIMEZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return OWNER_TIMEZONE;
  }
}

export function parseTimeToMinutes(hhmm: string): number | null {
  const match = TIME_PATTERN.exec(hhmm.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Returns the YYYY-MM-DD calendar date and day-of-week (0=Sun..6=Sat) in Africa/Lagos (UTC+1).
 */
export function getLagosDateParts(utcMs: number): {
  year: number;
  month: number;
  day: number;
  dayOfWeek: DayOfWeekIndex;
  dateStr: string;
} {
  const shifted = new Date(utcMs + OWNER_UTC_OFFSET_MINUTES * MS_PER_MIN);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const dayOfWeek = shifted.getUTCDay() as DayOfWeekIndex;
  return {
    year,
    month,
    day,
    dayOfWeek,
    dateStr: `${year}-${pad2(month)}-${pad2(day)}`,
  };
}

/**
 * Converts a calendar date ("YYYY-MM-DD") + minute-of-day in Africa/Lagos (UTC+1) to UTC epoch ms.
 */
export function lagosDateMinutesToUtcMs(
  dateStr: string,
  minuteOfDay: number
): number {
  const [year, month, day] = dateStr.split("-").map(Number);
  const hours = Math.floor(minuteOfDay / 60);
  const minutes = minuteOfDay % 60;
  return (
    Date.UTC(year, month - 1, day, hours, minutes, 0, 0) -
    OWNER_UTC_OFFSET_MINUTES * MS_PER_MIN
  );
}

export function addDaysToLagosDate(dateStr: string, deltaDays: number): string {
  const baseMs = lagosDateMinutesToUtcMs(dateStr, 12 * 60);
  return getLagosDateParts(baseMs + deltaDays * MS_PER_DAY).dateStr;
}

export function formatUtcPlus1Time(utcMs: number): string {
  const shifted = new Date(utcMs + OWNER_UTC_OFFSET_MINUTES * MS_PER_MIN);
  const h24 = shifted.getUTCHours();
  const m = shifted.getUTCMinutes();
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 || 12;
  return `${h12}:${pad2(m)} ${period} UTC+1`;
}

export function formatUtcPlus1Full(utcMs: number): string {
  const shifted = new Date(utcMs + OWNER_UTC_OFFSET_MINUTES * MS_PER_MIN);
  const wd = SHORT_DAY_NAMES[shifted.getUTCDay()];
  const mon = SHORT_MONTH_NAMES[shifted.getUTCMonth()];
  const day = shifted.getUTCDate();
  return `${wd}, ${mon} ${day} · ${formatUtcPlus1Time(utcMs)}`;
}

export function formatDayLabel(dateStr: string): {
  dayLabel: string;
  weekdayLabel: string;
  dayOfWeek: DayOfWeekIndex;
} {
  const [year, month, day] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  const dow = dt.getUTCDay() as DayOfWeekIndex;
  return {
    dayLabel: `${SHORT_DAY_NAMES[dow]}, ${SHORT_MONTH_NAMES[month - 1]} ${day}`,
    weekdayLabel: DAY_NAMES[dow],
    dayOfWeek: dow,
  };
}

export function formatTimeForTimeZone(
  utcMs: number,
  timeZone: string
): { shortTime: string; fullLabel: string } {
  const safeTz = sanitizeTimeZone(timeZone);
  if (safeTz === OWNER_TIMEZONE) {
    return {
      shortTime: formatUtcPlus1Time(utcMs),
      fullLabel: formatUtcPlus1Full(utcMs),
    };
  }

  try {
    const dt = new Date(utcMs);
    const shortTime = new Intl.DateTimeFormat("en-US", {
      timeZone: safeTz,
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(dt);
    const datePart = new Intl.DateTimeFormat("en-US", {
      timeZone: safeTz,
      weekday: "short",
      month: "short",
      day: "numeric",
    }).format(dt);
    return {
      shortTime,
      fullLabel: `${datePart} · ${shortTime}`,
    };
  } catch {
    return {
      shortTime: formatUtcPlus1Time(utcMs),
      fullLabel: formatUtcPlus1Full(utcMs),
    };
  }
}

export function formatCurrentLagosDateTime(nowMs = Date.now()): string {
  const parts = getLagosDateParts(nowMs);
  const dayInfo = formatDayLabel(parts.dateStr);
  return `${dayInfo.weekdayLabel}, ${parts.dateStr} · ${formatUtcPlus1Time(nowMs)} (Africa/Lagos)`;
}

interface BusyInterval {
  startMs: number;
  endMs: number;
}

const BLOCKING_STATUSES = new Set<InterviewBooking["status"]>([
  "pending",
  "confirmed",
  "manual_block",
]);

export function collectBlockingIntervals(
  store: ScheduleRelayStoreData
): BusyInterval[] {
  const bufferMs = Math.max(0, store.schedule.bufferMinutes) * MS_PER_MIN;
  const intervals: BusyInterval[] = [];

  for (const booking of store.bookings) {
    if (!BLOCKING_STATUSES.has(booking.status)) continue;
    const s = Date.parse(booking.startIso);
    const e = Date.parse(booking.endIso);
    if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) continue;
    intervals.push({ startMs: s - bufferMs, endMs: e + bufferMs });
  }

  for (const win of store.calendlySync.busyWindows) {
    const s = Date.parse(win.startIso);
    const e = Date.parse(win.endIso);
    if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) continue;
    intervals.push({ startMs: s - bufferMs, endMs: e + bufferMs });
  }

  return intervals;
}

function hasOverlap(
  startMs: number,
  endMs: number,
  busy: BusyInterval[]
): boolean {
  for (const interval of busy) {
    if (startMs < interval.endMs && endMs > interval.startMs) {
      return true;
    }
  }
  return false;
}

function buildSlotObject(
  startMs: number,
  durationMinutes: number,
  visitorTimezone: string
): AvailabilitySlot {
  const endMs = startMs + durationMinutes * MS_PER_MIN;
  const lagosParts = getLagosDateParts(startMs);
  const visitorFmt = formatTimeForTimeZone(startMs, visitorTimezone);

  return {
    startIso: new Date(startMs).toISOString(),
    endIso: new Date(endMs).toISOString(),
    durationMinutes,
    dateLagos: lagosParts.dateStr,
    labelUtcPlus1: formatUtcPlus1Time(startMs),
    fullLabelUtcPlus1: formatUtcPlus1Full(startMs),
    labelVisitor: visitorFmt.shortTime,
    fullLabelVisitor: visitorFmt.fullLabel,
    visitorTimezone,
  };
}

function resolveDayWindow(
  store: ScheduleRelayStoreData,
  dateStr: string
): { startMin: number; endMin: number } | null {
  const override = store.schedule.dateOverrides[dateStr];
  if (override) {
    if (override.unavailable) return null;
    if (override.start && override.end) {
      const s = parseTimeToMinutes(override.start);
      const e = parseTimeToMinutes(override.end);
      if (s !== null && e !== null && e > s) {
        return { startMin: s, endMin: e };
      }
    }
  }

  const { dayOfWeek } = formatDayLabel(dateStr);
  const rule = store.schedule.weeklyRules.find(
    (r) => r.dayOfWeek === dayOfWeek
  );
  if (!rule || !rule.enabled) return null;

  const s = parseTimeToMinutes(rule.start);
  const e = parseTimeToMinutes(rule.end);
  if (s === null || e === null || e <= s) return null;
  return { startMin: s, endMin: e };
}

export function computeAvailability(params: {
  store: ScheduleRelayStoreData;
  targetDate?: string;
  rangeDays?: number;
  durationMinutes?: number;
  visitorTimezone?: string;
  nowMs?: number;
  ignoreAcceptingToggle?: boolean;
}): {
  days: AvailabilityDayGroup[];
  totalOpenSlots: number;
  nextAvailableSlot: AvailabilitySlot | null;
  visitorTimezone: string;
} {
  const nowMs = params.nowMs ?? Date.now();
  const visitorTimezone = sanitizeTimeZone(params.visitorTimezone);
  const schedule = params.store.schedule;

  if (!schedule.acceptingBookings && !params.ignoreAcceptingToggle) {
    return {
      days: [],
      totalOpenSlots: 0,
      nextAvailableSlot: null,
      visitorTimezone,
    };
  }

  const durationMinutes = Math.min(
    90,
    Math.max(15, Math.round(params.durationMinutes ?? schedule.defaultDurationMinutes))
  );
  const stepMinutes = durationMinutes <= 15 ? 15 : 30;
  const minNoticeMs = Math.max(0, schedule.minNoticeHours) * MS_PER_HOUR;
  const earliestAllowedMs = nowMs + minNoticeMs;

  const todayLagos = getLagosDateParts(nowMs).dateStr;
  const maxHorizonDays = Math.min(60, Math.max(1, schedule.horizonDays));
  const lastAllowedDate = addDaysToLagosDate(todayLagos, maxHorizonDays);

  let startDate = todayLagos;
  let numDays = Math.min(
    maxHorizonDays + 1,
    Math.max(1, Math.round(params.rangeDays ?? maxHorizonDays))
  );

  if (params.targetDate && isValidDateString(params.targetDate)) {
    startDate = params.targetDate.trim();
    numDays = Math.min(
      maxHorizonDays + 1,
      Math.max(1, Math.round(params.rangeDays ?? 1))
    );
  }

  const busy = collectBlockingIntervals(params.store);
  const days: AvailabilityDayGroup[] = [];
  let totalOpenSlots = 0;
  let nextAvailableSlot: AvailabilitySlot | null = null;

  for (let offset = 0; offset < numDays; offset++) {
    const dateStr = addDaysToLagosDate(startDate, offset);
    if (dateStr < todayLagos || dateStr > lastAllowedDate) continue;

    const window = resolveDayWindow(params.store, dateStr);
    if (!window) continue;

    const slots: AvailabilitySlot[] = [];
    for (
      let minute = window.startMin;
      minute + durationMinutes <= window.endMin;
      minute += stepMinutes
    ) {
      const slotStartMs = lagosDateMinutesToUtcMs(dateStr, minute);
      const slotEndMs = slotStartMs + durationMinutes * MS_PER_MIN;
      if (slotStartMs < earliestAllowedMs) continue;
      if (hasOverlap(slotStartMs, slotEndMs, busy)) continue;

      const slot = buildSlotObject(slotStartMs, durationMinutes, visitorTimezone);
      slots.push(slot);
      totalOpenSlots += 1;
      if (!nextAvailableSlot) {
        nextAvailableSlot = slot;
      }
    }

    if (slots.length > 0) {
      const { dayLabel, weekdayLabel } = formatDayLabel(dateStr);
      days.push({
        date: dateStr,
        dayLabel,
        weekdayLabel,
        slots,
      });
    }
  }

  return {
    days,
    totalOpenSlots,
    nextAvailableSlot,
    visitorTimezone,
  };
}

export function validateSlotForBooking(params: {
  store: ScheduleRelayStoreData;
  startIso: string;
  durationMinutes?: number;
  visitorTimezone?: string;
  nowMs?: number;
}):
  | {
      available: true;
      slot: AvailabilitySlot;
    }
  | {
      available: false;
      reason: string;
      nearestAlternatives: AvailabilitySlot[];
    } {
  const nowMs = params.nowMs ?? Date.now();
  const schedule = params.store.schedule;
  const visitorTimezone = sanitizeTimeZone(params.visitorTimezone);
  const durationMinutes = Math.min(
    90,
    Math.max(15, Math.round(params.durationMinutes ?? schedule.defaultDurationMinutes))
  );

  const getAlternatives = (): AvailabilitySlot[] => {
    const avail = computeAvailability({
      store: params.store,
      rangeDays: schedule.horizonDays,
      durationMinutes,
      visitorTimezone,
      nowMs,
    });
    const flat: AvailabilitySlot[] = [];
    for (const day of avail.days) {
      for (const s of day.slots) {
        flat.push(s);
        if (flat.length >= 4) return flat;
      }
    }
    return flat;
  };

  if (!schedule.acceptingBookings) {
    return {
      available: false,
      reason:
        "Interview scheduling is currently paused. You can still relay a private message to Akaolisa.",
      nearestAlternatives: [],
    };
  }

  const startMs = Date.parse(params.startIso);
  if (!Number.isFinite(startMs)) {
    return {
      available: false,
      reason: "Invalid slot start timestamp.",
      nearestAlternatives: getAlternatives(),
    };
  }

  const endMs = startMs + durationMinutes * MS_PER_MIN;
  const minNoticeMs = Math.max(0, schedule.minNoticeHours) * MS_PER_HOUR;
  if (startMs < nowMs + minNoticeMs) {
    return {
      available: false,
      reason: `Please pick a time at least ${schedule.minNoticeHours} hours in advance.`,
      nearestAlternatives: getAlternatives(),
    };
  }

  const todayLagos = getLagosDateParts(nowMs).dateStr;
  const lastAllowedDate = addDaysToLagosDate(todayLagos, schedule.horizonDays);
  const startParts = getLagosDateParts(startMs);
  const endParts = getLagosDateParts(endMs - 1000);

  if (startParts.dateStr > lastAllowedDate) {
    return {
      available: false,
      reason: `Bookings are currently open up to ${schedule.horizonDays} days ahead.`,
      nearestAlternatives: getAlternatives(),
    };
  }

  if (startParts.dateStr !== endParts.dateStr) {
    return {
      available: false,
      reason: "The requested slot crosses outside working hours.",
      nearestAlternatives: getAlternatives(),
    };
  }

  const window = resolveDayWindow(params.store, startParts.dateStr);
  if (!window) {
    return {
      available: false,
      reason: `Akaolisa is unavailable on ${formatDayLabel(startParts.dateStr).dayLabel}.`,
      nearestAlternatives: getAlternatives(),
    };
  }

  const shiftedStart = new Date(startMs + OWNER_UTC_OFFSET_MINUTES * MS_PER_MIN);
  const startMinute =
    shiftedStart.getUTCHours() * 60 + shiftedStart.getUTCMinutes();
  const endMinute = startMinute + durationMinutes;

  if (startMinute < window.startMin || endMinute > window.endMin) {
    return {
      available: false,
      reason: `That time is outside Akaolisa's available hours on ${formatDayLabel(startParts.dateStr).dayLabel} (UTC+1).`,
      nearestAlternatives: getAlternatives(),
    };
  }

  const busy = collectBlockingIntervals(params.store);
  if (hasOverlap(startMs, endMs, busy)) {
    return {
      available: false,
      reason:
        "That slot has just been held or conflicts with an existing commitment.",
      nearestAlternatives: getAlternatives(),
    };
  }

  return {
    available: true,
    slot: buildSlotObject(startMs, durationMinutes, visitorTimezone),
  };
}

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function toIcsUtcTimestamp(iso: string): string {
  const dt = new Date(iso);
  return dt
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

export function buildIcsContent(booking: InterviewBooking): string {
  const nowStamp = toIcsUtcTimestamp(new Date().toISOString());
  const startStamp = toIcsUtcTimestamp(booking.startIso);
  const endStamp = toIcsUtcTimestamp(booking.endIso);
  const summary = `${booking.interviewType}: ${booking.name} × ${PROFILE.displayName}`;
  const location =
    booking.meetingLink || "Video Call (link shared by Akaolisa Enwedo)";
  const descriptionParts = [
    `Reference: ${booking.referenceCode}`,
    `Guest: ${booking.name} (${booking.email})`,
    booking.company ? `Company: ${booking.company}` : "",
    booking.notes ? `Notes: ${booking.notes}` : "",
    booking.meetingLink ? `Meeting Link: ${booking.meetingLink}` : "",
  ].filter(Boolean);

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//OXAKALABS//Portfolio Schedule Concierge//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${booking.id}@oxakalabs.xyz`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART:${startStamp}`,
    `DTEND:${endStamp}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join("\n"))}`,
    `ORGANIZER;CN=${escapeIcsText(PROFILE.displayName)}:mailto:${PROFILE.email}`,
    `ATTENDEE;CN=${escapeIcsText(booking.name)};RSVP=TRUE:mailto:${booking.email}`,
    "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
