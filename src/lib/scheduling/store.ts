import crypto from "crypto";
import fs from "fs/promises";
import os from "os";
import path from "path";
import type { GeoInfo } from "@/lib/telemetry/types";
import {
  formatTimeForTimeZone,
  formatUtcPlus1Full,
  isValidDateString,
  isValidTimeString,
  OWNER_TIMEZONE,
  OWNER_UTC_OFFSET_MINUTES,
  validateSlotForBooking,
} from "./availability";
import type {
  AvailabilitySlot,
  CalendlySyncState,
  ConversationSnippetTurn,
  DateAvailabilityOverride,
  InterviewBooking,
  InterviewBookingSource,
  InterviewBookingStatus,
  MeetingTypeOption,
  PrivateRelayCategory,
  PrivateRelayMessage,
  PrivateRelayReplyLog,
  PrivateRelaySource,
  PrivateRelayStatus,
  ScheduleConfig,
  ScheduleRelayStoreData,
  ScheduleRelaySummaryCounts,
  WeeklyDayRule,
} from "./types";

const STORE_SCHEMA_VERSION = 1;
const UPSTASH_SCHEDULE_KEY = "oxakalabs:portfolio:schedule-relay:v1";
const UPSTASH_SYNC_MIN_INTERVAL_MS = 2500;
const MAX_BOOKINGS = 500;
const MAX_RELAY_MESSAGES = 600;

interface UpstashConfig {
  url: string;
  token: string;
}

interface ScheduleRelayRuntimeSingleton {
  data: ScheduleRelayStoreData | null;
  loaded: boolean;
  loadingPromise: Promise<ScheduleRelayStoreData> | null;
  writeChain: Promise<void>;
  driver: "upstash-redis" | "local-disk" | "tmp-disk" | "memory-only";
  location: string;
  lastSavedAt: number | null;
  lastError: string | null;
  lastRemoteHydrateAt: number;
  rateLimits: Map<string, number[]>;
}

declare global {
  var __akaolisaScheduleRelayRuntime__:
    | ScheduleRelayRuntimeSingleton
    | undefined;
}

function getSingleton(): ScheduleRelayRuntimeSingleton {
  if (!globalThis.__akaolisaScheduleRelayRuntime__) {
    globalThis.__akaolisaScheduleRelayRuntime__ = {
      data: null,
      loaded: false,
      loadingPromise: null,
      writeChain: Promise.resolve(),
      driver: "memory-only",
      location: "in-memory",
      lastSavedAt: null,
      lastError: null,
      lastRemoteHydrateAt: 0,
      rateLimits: new Map(),
    };
  }
  return globalThis.__akaolisaScheduleRelayRuntime__;
}

export function createDefaultMeetingTypes(): MeetingTypeOption[] {
  return [
    {
      id: "technical-interview",
      label: "Technical Interview",
      durationMinutes: 30,
      description:
        "Engineering role evaluation, systems architecture discussion, or technical screen.",
    },
    {
      id: "project-discovery",
      label: "Project Discovery Call",
      durationMinutes: 30,
      description:
        "Scope a Full-Stack SaaS, DevOps/Cloud, Multi-Agent AI, Quant, or HealthTech build.",
    },
    {
      id: "advisory-deep-dive",
      label: "Architecture & Advisory",
      durationMinutes: 45,
      description:
        "Deep-dive infrastructure audit, AI orchestration roadmap, or technical advisory.",
    },
  ];
}

export function createDefaultWeeklyRules(): WeeklyDayRule[] {
  return [
    { dayOfWeek: 0, enabled: false, start: "10:00", end: "15:00" }, // Sun
    { dayOfWeek: 1, enabled: true, start: "09:00", end: "18:00" }, // Mon
    { dayOfWeek: 2, enabled: true, start: "09:00", end: "18:00" }, // Tue
    { dayOfWeek: 3, enabled: true, start: "09:00", end: "18:00" }, // Wed
    { dayOfWeek: 4, enabled: true, start: "09:00", end: "18:00" }, // Thu
    { dayOfWeek: 5, enabled: true, start: "09:00", end: "18:00" }, // Fri
    { dayOfWeek: 6, enabled: false, start: "10:00", end: "16:00" }, // Sat
  ];
}

export function createDefaultScheduleConfig(): ScheduleConfig {
  return {
    acceptingBookings: true,
    timeZone: OWNER_TIMEZONE,
    utcOffsetMinutes: OWNER_UTC_OFFSET_MINUTES,
    utcOffsetLabel: "UTC+1",
    defaultDurationMinutes: 30,
    bufferMinutes: 15,
    minNoticeHours: 4,
    horizonDays: 14,
    weeklyRules: createDefaultWeeklyRules(),
    dateOverrides: {},
    meetingTypes: createDefaultMeetingTypes(),
    calendlyUrlOverride: undefined,
    defaultMeetingLocation: "Google Meet (link sent on confirmation)",
    updatedAt: Date.now(),
  };
}

function createEmptyScheduleRelayStore(): ScheduleRelayStoreData {
  const now = Date.now();
  return {
    schemaVersion: STORE_SCHEMA_VERSION,
    createdAt: now,
    updatedAt: now,
    schedule: createDefaultScheduleConfig(),
    bookings: [],
    relayMessages: [],
    calendlySync: {
      lastSyncedAt: null,
      lastError: null,
      busyWindows: [],
    },
  };
}

function normalizeWeeklyRules(raw: unknown): WeeklyDayRule[] {
  const defaults = createDefaultWeeklyRules();
  if (!Array.isArray(raw)) return defaults;

  const byDay = new Map<number, WeeklyDayRule>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Partial<WeeklyDayRule>;
    const day = Number(obj.dayOfWeek);
    if (!Number.isInteger(day) || day < 0 || day > 6) continue;
    const start =
      typeof obj.start === "string" && isValidTimeString(obj.start)
        ? obj.start.trim()
        : "09:00";
    const end =
      typeof obj.end === "string" && isValidTimeString(obj.end)
        ? obj.end.trim()
        : "18:00";
    byDay.set(day, {
      dayOfWeek: day as WeeklyDayRule["dayOfWeek"],
      enabled: Boolean(obj.enabled),
      start,
      end,
    });
  }

  return defaults.map((def) => byDay.get(def.dayOfWeek) ?? def);
}

function normalizeDateOverrides(
  raw: unknown
): Record<string, DateAvailabilityOverride> {
  if (!raw || typeof raw !== "object") return {};
  const result: Record<string, DateAvailabilityOverride> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!isValidDateString(key) || !val || typeof val !== "object") continue;
    const obj = val as Partial<DateAvailabilityOverride>;
    result[key] = {
      date: key,
      unavailable: Boolean(obj.unavailable),
      start:
        typeof obj.start === "string" && isValidTimeString(obj.start)
          ? obj.start.trim()
          : undefined,
      end:
        typeof obj.end === "string" && isValidTimeString(obj.end)
          ? obj.end.trim()
          : undefined,
      note: typeof obj.note === "string" ? obj.note.trim().slice(0, 160) : undefined,
    };
  }
  return result;
}

function normalizeLoadedStore(raw: unknown): ScheduleRelayStoreData {
  const base = createEmptyScheduleRelayStore();
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Partial<ScheduleRelayStoreData>;
  const rawSched = (obj.schedule ?? {}) as Partial<ScheduleConfig>;

  const meetingTypes =
    Array.isArray(rawSched.meetingTypes) && rawSched.meetingTypes.length > 0
      ? rawSched.meetingTypes
          .filter(
            (m): m is MeetingTypeOption =>
              Boolean(m && typeof m.id === "string" && typeof m.label === "string")
          )
          .slice(0, 8)
      : base.schedule.meetingTypes;

  return {
    schemaVersion: STORE_SCHEMA_VERSION,
    createdAt: typeof obj.createdAt === "number" ? obj.createdAt : base.createdAt,
    updatedAt: typeof obj.updatedAt === "number" ? obj.updatedAt : base.updatedAt,
    schedule: {
      acceptingBookings:
        typeof rawSched.acceptingBookings === "boolean"
          ? rawSched.acceptingBookings
          : base.schedule.acceptingBookings,
      timeZone: OWNER_TIMEZONE,
      utcOffsetMinutes: OWNER_UTC_OFFSET_MINUTES,
      utcOffsetLabel: "UTC+1",
      defaultDurationMinutes:
        typeof rawSched.defaultDurationMinutes === "number" &&
        Number.isFinite(rawSched.defaultDurationMinutes)
          ? Math.min(90, Math.max(15, Math.round(rawSched.defaultDurationMinutes)))
          : base.schedule.defaultDurationMinutes,
      bufferMinutes:
        typeof rawSched.bufferMinutes === "number" &&
        Number.isFinite(rawSched.bufferMinutes)
          ? Math.min(60, Math.max(0, Math.round(rawSched.bufferMinutes)))
          : base.schedule.bufferMinutes,
      minNoticeHours:
        typeof rawSched.minNoticeHours === "number" &&
        Number.isFinite(rawSched.minNoticeHours)
          ? Math.min(72, Math.max(0, Math.round(rawSched.minNoticeHours)))
          : base.schedule.minNoticeHours,
      horizonDays:
        typeof rawSched.horizonDays === "number" &&
        Number.isFinite(rawSched.horizonDays)
          ? Math.min(60, Math.max(1, Math.round(rawSched.horizonDays)))
          : base.schedule.horizonDays,
      weeklyRules: normalizeWeeklyRules(rawSched.weeklyRules),
      dateOverrides: normalizeDateOverrides(rawSched.dateOverrides),
      meetingTypes,
      calendlyUrlOverride:
        typeof rawSched.calendlyUrlOverride === "string" &&
        rawSched.calendlyUrlOverride.trim().length > 0
          ? rawSched.calendlyUrlOverride.trim()
          : undefined,
      defaultMeetingLocation:
        typeof rawSched.defaultMeetingLocation === "string" &&
        rawSched.defaultMeetingLocation.trim().length > 0
          ? rawSched.defaultMeetingLocation.trim().slice(0, 220)
          : base.schedule.defaultMeetingLocation,
      updatedAt:
        typeof rawSched.updatedAt === "number"
          ? rawSched.updatedAt
          : base.schedule.updatedAt,
    },
    bookings: Array.isArray(obj.bookings)
      ? obj.bookings.slice(-MAX_BOOKINGS)
      : [],
    relayMessages: Array.isArray(obj.relayMessages)
      ? obj.relayMessages.slice(-MAX_RELAY_MESSAGES)
      : [],
    calendlySync: {
      lastSyncedAt:
        typeof obj.calendlySync?.lastSyncedAt === "number"
          ? obj.calendlySync.lastSyncedAt
          : null,
      lastError:
        typeof obj.calendlySync?.lastError === "string"
          ? obj.calendlySync.lastError
          : null,
      userUri:
        typeof obj.calendlySync?.userUri === "string"
          ? obj.calendlySync.userUri
          : undefined,
      userName:
        typeof obj.calendlySync?.userName === "string"
          ? obj.calendlySync.userName
          : undefined,
      schedulingUrlFromApi:
        typeof obj.calendlySync?.schedulingUrlFromApi === "string"
          ? obj.calendlySync.schedulingUrlFromApi
          : undefined,
      busyWindows: Array.isArray(obj.calendlySync?.busyWindows)
        ? obj.calendlySync.busyWindows.slice(0, 300)
        : [],
    },
  };
}

function getUpstashConfig(): UpstashConfig | null {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ??
    process.env.KV_REST_API_URL ??
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ??
    process.env.KV_REST_API_TOKEN ??
    ""
  ).trim();

  if (url && token) {
    return { url, token };
  }
  return null;
}

function resolveDiskPaths(): { primaryPath: string; fallbackTmpPath: string } {
  const customDir = (process.env.TELEMETRY_DATA_DIR ?? "").trim();
  const primaryDir = customDir
    ? path.resolve(customDir)
    : path.join(process.cwd(), ".telemetry-data");
  const fallbackDir = path.join(os.tmpdir(), "akaolisa-portfolio-telemetry");
  return {
    primaryPath: path.join(primaryDir, "schedule-relay-store.json"),
    fallbackTmpPath: path.join(fallbackDir, "schedule-relay-store.json"),
  };
}

async function readFromUpstash(
  cfg: UpstashConfig
): Promise<ScheduleRelayStoreData | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(
      `${cfg.url}/get/${encodeURIComponent(UPSTASH_SCHEDULE_KEY)}`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${cfg.token}` },
        signal: controller.signal,
        cache: "no-store",
      }
    );
    clearTimeout(timeout);
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: string | null };
    if (!json.result) return createEmptyScheduleRelayStore();
    return normalizeLoadedStore(JSON.parse(json.result));
  } catch {
    clearTimeout(timeout);
    return null;
  }
}

async function writeToUpstash(
  cfg: UpstashConfig,
  data: ScheduleRelayStoreData
): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(`${cfg.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["SET", UPSTASH_SCHEDULE_KEY, JSON.stringify(data)],
      ]),
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timeout);
    return res.ok;
  } catch {
    clearTimeout(timeout);
    return false;
  }
}

async function readFromDisk(
  filePath: string
): Promise<ScheduleRelayStoreData | null> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    if (!raw.trim()) return createEmptyScheduleRelayStore();
    return normalizeLoadedStore(JSON.parse(raw));
  } catch {
    return null;
  }
}

async function writeAtomicDisk(
  filePath: string,
  data: ScheduleRelayStoreData
): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tmpFile = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(data), "utf8");
  await fs.rename(tmpFile, filePath);
}

async function hydrateStore(
  forceRemote = false
): Promise<ScheduleRelayStoreData> {
  const runtime = getSingleton();
  const upstash = getUpstashConfig();

  if (
    runtime.loaded &&
    runtime.data &&
    (!upstash ||
      (!forceRemote &&
        Date.now() - runtime.lastRemoteHydrateAt < UPSTASH_SYNC_MIN_INTERVAL_MS))
  ) {
    return runtime.data;
  }

  if (runtime.loadingPromise) {
    return runtime.loadingPromise;
  }

  runtime.loadingPromise = (async () => {
    try {
      if (upstash) {
        const remote = await readFromUpstash(upstash);
        if (remote) {
          runtime.data = remote;
          runtime.loaded = true;
          runtime.driver = "upstash-redis";
          runtime.location = `${new URL(upstash.url).host} (${UPSTASH_SCHEDULE_KEY})`;
          runtime.lastRemoteHydrateAt = Date.now();
          runtime.lastError = null;
          return remote;
        }
        runtime.lastError =
          "Upstash REST unreachable; fell back to local schedule store";
      }

      const { primaryPath, fallbackTmpPath } = resolveDiskPaths();
      const isVercel = Boolean(process.env.VERCEL);

      if (!isVercel) {
        const existing = await readFromDisk(primaryPath);
        if (existing) {
          runtime.data = existing;
          runtime.loaded = true;
          runtime.driver = "local-disk";
          runtime.location = primaryPath;
          return existing;
        }

        const fresh = runtime.data ?? createEmptyScheduleRelayStore();
        try {
          await writeAtomicDisk(primaryPath, fresh);
          runtime.data = fresh;
          runtime.loaded = true;
          runtime.driver = "local-disk";
          runtime.location = primaryPath;
          runtime.lastSavedAt = Date.now();
          return fresh;
        } catch {
          // Fall through to tmp disk
        }
      }

      const existingTmp = await readFromDisk(fallbackTmpPath);
      if (existingTmp) {
        runtime.data = existingTmp;
        runtime.loaded = true;
        runtime.driver = "tmp-disk";
        runtime.location = fallbackTmpPath;
        return existingTmp;
      }

      const fresh = runtime.data ?? createEmptyScheduleRelayStore();
      try {
        await writeAtomicDisk(fallbackTmpPath, fresh);
        runtime.data = fresh;
        runtime.loaded = true;
        runtime.driver = "tmp-disk";
        runtime.location = fallbackTmpPath;
        runtime.lastSavedAt = Date.now();
        return fresh;
      } catch (err) {
        runtime.data = fresh;
        runtime.loaded = true;
        runtime.driver = "memory-only";
        runtime.location = "globalThis schedule buffer";
        runtime.lastError =
          err instanceof Error ? err.message : "Filesystem read-only";
        return fresh;
      }
    } finally {
      runtime.loadingPromise = null;
    }
  })();

  return runtime.loadingPromise;
}

async function persistStore(data: ScheduleRelayStoreData): Promise<void> {
  const runtime = getSingleton();
  data.updatedAt = Date.now();

  const upstash = getUpstashConfig();
  if (upstash) {
    const ok = await writeToUpstash(upstash, data);
    if (ok) {
      runtime.driver = "upstash-redis";
      runtime.location = `${new URL(upstash.url).host} (${UPSTASH_SCHEDULE_KEY})`;
      runtime.lastSavedAt = Date.now();
      runtime.lastRemoteHydrateAt = Date.now();
      runtime.lastError = null;
      return;
    }
    runtime.lastError = "Upstash schedule write failed; persisted locally";
  }

  const { primaryPath, fallbackTmpPath } = resolveDiskPaths();
  if (
    runtime.driver === "local-disk" ||
    (!process.env.VERCEL && runtime.driver !== "tmp-disk")
  ) {
    try {
      await writeAtomicDisk(primaryPath, data);
      runtime.driver = "local-disk";
      runtime.location = primaryPath;
      runtime.lastSavedAt = Date.now();
      runtime.lastError = null;
      return;
    } catch {
      // Fallback to tmp
    }
  }

  try {
    await writeAtomicDisk(fallbackTmpPath, data);
    runtime.driver = "tmp-disk";
    runtime.location = fallbackTmpPath;
    runtime.lastSavedAt = Date.now();
  } catch (err) {
    runtime.driver = "memory-only";
    runtime.lastError =
      err instanceof Error ? err.message : "Disk persistence unavailable";
  }
}

function enqueueScheduleMutation<T>(
  mutator: (store: ScheduleRelayStoreData) => T | Promise<T>
): Promise<T> {
  const runtime = getSingleton();
  const next = runtime.writeChain.then(async () => {
    const store = await hydrateStore(Boolean(getUpstashConfig()));
    const result = await mutator(store);
    await persistStore(store);
    return result;
  });

  runtime.writeChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
}

function generateReferenceCode(prefix: "INT" | "RLY"): string {
  const num = crypto.randomInt(1000, 9999);
  return `OXK-${prefix}-${num}`;
}

export function checkPublicActionRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const runtime = getSingleton();
  const now = Date.now();
  const list = (runtime.rateLimits.get(bucketKey) ?? []).filter(
    (ts) => now - ts < windowMs
  );
  if (list.length >= maxRequests) {
    const oldest = list[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((windowMs - (now - oldest)) / 1000)
    );
    runtime.rateLimits.set(bucketKey, list);
    return { allowed: false, retryAfterSeconds };
  }
  list.push(now);
  runtime.rateLimits.set(bucketKey, list);
  return { allowed: true, retryAfterSeconds: 0 };
}

export async function getScheduleRelayStore(options?: {
  forceRemote?: boolean;
}): Promise<ScheduleRelayStoreData> {
  return hydrateStore(Boolean(options?.forceRemote));
}

export async function getScheduleRelayStorageStatus() {
  await hydrateStore(false);
  const runtime = getSingleton();
  const labelMap = {
    "upstash-redis": "Upstash Redis / Vercel KV (Isolated Schedule Key)",
    "local-disk": "Isolated Local Disk Store (Immune to Telemetry Reset)",
    "tmp-disk": "Serverless /tmp Warm Store",
    "memory-only": "In-Memory Buffer",
  } as const;

  return {
    driver: runtime.driver,
    label: labelMap[runtime.driver],
    durable:
      runtime.driver === "upstash-redis" || runtime.driver === "local-disk",
    distributed: runtime.driver === "upstash-redis",
    location: runtime.location,
    lastSavedAt: runtime.lastSavedAt,
    lastError: runtime.lastError,
  };
}

export function computeScheduleRelayCounts(
  store: ScheduleRelayStoreData,
  hasEffectiveCalendlyUrl: boolean
): ScheduleRelaySummaryCounts {
  const now = Date.now();
  const unreadRelays = store.relayMessages.filter(
    (m) => m.status === "unread"
  ).length;
  const pendingBookings = store.bookings.filter(
    (b) => b.status === "pending"
  ).length;
  const confirmedUpcoming = store.bookings.filter((b) => {
    if (b.status !== "confirmed") return false;
    const startMs = Date.parse(b.startIso);
    return Number.isFinite(startMs) && startMs >= now - 60 * 60 * 1000;
  }).length;

  return {
    unreadRelays,
    pendingBookings,
    confirmedUpcoming,
    acceptingBookings: store.schedule.acceptingBookings,
    calendlyConfigured: hasEffectiveCalendlyUrl,
  };
}

export async function updateScheduleConfig(
  patch: Partial<
    Pick<
      ScheduleConfig,
      | "acceptingBookings"
      | "defaultDurationMinutes"
      | "bufferMinutes"
      | "minNoticeHours"
      | "horizonDays"
      | "weeklyRules"
      | "meetingTypes"
      | "calendlyUrlOverride"
      | "defaultMeetingLocation"
    >
  >
): Promise<ScheduleConfig> {
  return enqueueScheduleMutation((store) => {
    const s = store.schedule;
    if (typeof patch.acceptingBookings === "boolean") {
      s.acceptingBookings = patch.acceptingBookings;
    }
    if (
      typeof patch.defaultDurationMinutes === "number" &&
      Number.isFinite(patch.defaultDurationMinutes)
    ) {
      s.defaultDurationMinutes = Math.min(
        90,
        Math.max(15, Math.round(patch.defaultDurationMinutes))
      );
    }
    if (
      typeof patch.bufferMinutes === "number" &&
      Number.isFinite(patch.bufferMinutes)
    ) {
      s.bufferMinutes = Math.min(60, Math.max(0, Math.round(patch.bufferMinutes)));
    }
    if (
      typeof patch.minNoticeHours === "number" &&
      Number.isFinite(patch.minNoticeHours)
    ) {
      s.minNoticeHours = Math.min(72, Math.max(0, Math.round(patch.minNoticeHours)));
    }
    if (
      typeof patch.horizonDays === "number" &&
      Number.isFinite(patch.horizonDays)
    ) {
      s.horizonDays = Math.min(60, Math.max(1, Math.round(patch.horizonDays)));
    }
    if (patch.weeklyRules) {
      s.weeklyRules = normalizeWeeklyRules(patch.weeklyRules);
    }
    if (Array.isArray(patch.meetingTypes) && patch.meetingTypes.length > 0) {
      s.meetingTypes = patch.meetingTypes.slice(0, 8);
    }
    if ("calendlyUrlOverride" in patch) {
      s.calendlyUrlOverride =
        typeof patch.calendlyUrlOverride === "string" &&
        patch.calendlyUrlOverride.trim().length > 0
          ? patch.calendlyUrlOverride.trim()
          : undefined;
    }
    if ("defaultMeetingLocation" in patch) {
      s.defaultMeetingLocation =
        typeof patch.defaultMeetingLocation === "string" &&
        patch.defaultMeetingLocation.trim().length > 0
          ? patch.defaultMeetingLocation.trim().slice(0, 220)
          : undefined;
    }
    s.updatedAt = Date.now();
    return s;
  });
}

export async function upsertDateOverride(
  override: DateAvailabilityOverride
): Promise<Record<string, DateAvailabilityOverride>> {
  return enqueueScheduleMutation((store) => {
    store.schedule.dateOverrides[override.date] = {
      date: override.date,
      unavailable: Boolean(override.unavailable),
      start: override.unavailable ? undefined : override.start,
      end: override.unavailable ? undefined : override.end,
      note: override.note?.trim().slice(0, 160) || undefined,
    };
    store.schedule.updatedAt = Date.now();
    return store.schedule.dateOverrides;
  });
}

export async function removeDateOverride(
  date: string
): Promise<Record<string, DateAvailabilityOverride>> {
  return enqueueScheduleMutation((store) => {
    delete store.schedule.dateOverrides[date];
    store.schedule.updatedAt = Date.now();
    return store.schedule.dateOverrides;
  });
}

export async function createBookingWithRelayAtomic(params: {
  name: string;
  email: string;
  company?: string;
  interviewType: string;
  startIso: string;
  durationMinutes?: number;
  notes: string;
  source: InterviewBookingSource;
  visitorTimezone?: string;
  conversationSnippet?: ConversationSnippetTurn[];
  ip: string;
  geo: GeoInfo;
  sessionId?: string;
  visitorId?: string;
}): Promise<
  | {
      ok: true;
      booking: InterviewBooking;
      relay: PrivateRelayMessage;
      slot: AvailabilitySlot;
    }
  | {
      ok: false;
      reason: string;
      nearestAlternatives: AvailabilitySlot[];
    }
> {
  return enqueueScheduleMutation((store) => {
    const check = validateSlotForBooking({
      store,
      startIso: params.startIso,
      durationMinutes: params.durationMinutes,
      visitorTimezone: params.visitorTimezone,
    });

    if (!check.available) {
      return {
        ok: false as const,
        reason: check.reason,
        nearestAlternatives: check.nearestAlternatives,
      };
    }

    const now = Date.now();
    const bookingId = generateId("bk");
    const relayId = generateId("rly");
    const referenceCode = generateReferenceCode("INT");
    const startMs = Date.parse(check.slot.startIso);
    const utcPlus1Label = formatUtcPlus1Full(startMs);
    const visitorFmt = formatTimeForTimeZone(startMs, check.slot.visitorTimezone);

    const booking: InterviewBooking = {
      id: bookingId,
      referenceCode,
      createdAt: now,
      updatedAt: now,
      status: "pending",
      source: params.source,
      startIso: check.slot.startIso,
      endIso: check.slot.endIso,
      durationMinutes: check.slot.durationMinutes,
      visitorTimezone: check.slot.visitorTimezone,
      interviewType: params.interviewType.trim().slice(0, 80) || "Technical Interview",
      name: params.name.trim().slice(0, 120),
      email: params.email.trim().slice(0, 160),
      company: params.company?.trim().slice(0, 120) || undefined,
      notes: params.notes.trim().slice(0, 1500),
      meetingLink: store.schedule.defaultMeetingLocation,
      relayMessageId: relayId,
      ip: params.ip,
      geo: params.geo,
      sessionId: params.sessionId,
      visitorId: params.visitorId,
    };

    const relay: PrivateRelayMessage = {
      id: relayId,
      referenceCode,
      timestamp: now,
      updatedAt: now,
      status: "unread",
      source: params.source === "ai_assistant" ? "ai_tool" : "contact_booking",
      category: "interview_request",
      urgency: "high",
      name: booking.name,
      email: booking.email,
      company: booking.company,
      subject: `${booking.interviewType} Hold · ${utcPlus1Label}`,
      message:
        booking.notes ||
        `Requested ${booking.interviewType} (${booking.durationMinutes} min) for ${utcPlus1Label} (${visitorFmt.fullLabel}).`,
      linkedBookingId: bookingId,
      preferredWindow: `${utcPlus1Label} (Visitor: ${visitorFmt.fullLabel})`,
      visitorTimezone: booking.visitorTimezone,
      conversationSnippet: (params.conversationSnippet ?? []).slice(-6),
      adminNote: "",
      replies: [],
      ip: params.ip,
      geo: params.geo,
      sessionId: params.sessionId,
      visitorId: params.visitorId,
    };

    store.bookings.push(booking);
    if (store.bookings.length > MAX_BOOKINGS) {
      store.bookings.splice(0, store.bookings.length - MAX_BOOKINGS);
    }

    store.relayMessages.push(relay);
    if (store.relayMessages.length > MAX_RELAY_MESSAGES) {
      store.relayMessages.splice(0, store.relayMessages.length - MAX_RELAY_MESSAGES);
    }

    return {
      ok: true as const,
      booking,
      relay,
      slot: check.slot,
    };
  });
}

export async function createManualBookingOrBlock(params: {
  status: "confirmed" | "manual_block";
  startIso: string;
  durationMinutes: number;
  title: string;
  name?: string;
  email?: string;
  notes?: string;
  meetingLink?: string;
  ip: string;
  geo: GeoInfo;
}): Promise<InterviewBooking> {
  return enqueueScheduleMutation((store) => {
    const startMs = Date.parse(params.startIso);
    const durationMinutes = Math.min(480, Math.max(15, Math.round(params.durationMinutes)));
    const endMs = startMs + durationMinutes * 60 * 1000;
    const now = Date.now();

    const booking: InterviewBooking = {
      id: generateId("bk"),
      referenceCode: generateReferenceCode("INT"),
      createdAt: now,
      updatedAt: now,
      status: params.status,
      source: "admin_manual",
      startIso: new Date(startMs).toISOString(),
      endIso: new Date(endMs).toISOString(),
      durationMinutes,
      visitorTimezone: OWNER_TIMEZONE,
      interviewType: params.title.trim().slice(0, 80) || "Blocked Window",
      name:
        params.name?.trim().slice(0, 120) ||
        (params.status === "manual_block" ? "Busy / Blocked" : "Manual Meeting"),
      email: params.email?.trim().slice(0, 160) || "",
      notes: params.notes?.trim().slice(0, 1000) || "",
      meetingLink: params.meetingLink?.trim().slice(0, 260) || undefined,
      ip: params.ip,
      geo: params.geo,
    };

    store.bookings.push(booking);
    if (store.bookings.length > MAX_BOOKINGS) {
      store.bookings.splice(0, store.bookings.length - MAX_BOOKINGS);
    }
    return booking;
  });
}

export async function updateBookingStatus(params: {
  bookingId: string;
  status: InterviewBookingStatus;
  meetingLink?: string;
  adminNote?: string;
}): Promise<InterviewBooking | null> {
  return enqueueScheduleMutation((store) => {
    const booking = store.bookings.find((b) => b.id === params.bookingId);
    if (!booking) return null;

    booking.status = params.status;
    if (typeof params.meetingLink === "string") {
      booking.meetingLink = params.meetingLink.trim().slice(0, 260) || undefined;
    }
    if (typeof params.adminNote === "string") {
      booking.adminNote = params.adminNote.trim().slice(0, 600);
    }
    booking.updatedAt = Date.now();

    // Keep linked Private Relay entry synchronized
    if (booking.relayMessageId) {
      const linked = store.relayMessages.find(
        (r) => r.id === booking.relayMessageId
      );
      if (linked && linked.status === "unread") {
        linked.status =
          params.status === "confirmed" || params.status === "declined"
            ? "replied"
            : "read";
        linked.updatedAt = Date.now();
      }
    }

    return booking;
  });
}

export async function createPrivateRelayMessage(params: {
  source: PrivateRelaySource;
  category: PrivateRelayCategory;
  urgency?: "normal" | "high";
  name: string;
  email: string;
  company?: string;
  subject: string;
  message: string;
  preferredWindow?: string;
  visitorTimezone?: string;
  conversationSnippet?: ConversationSnippetTurn[];
  ip: string;
  geo: GeoInfo;
  sessionId?: string;
  visitorId?: string;
}): Promise<PrivateRelayMessage> {
  return enqueueScheduleMutation((store) => {
    const now = Date.now();
    const relay: PrivateRelayMessage = {
      id: generateId("rly"),
      referenceCode: generateReferenceCode("RLY"),
      timestamp: now,
      updatedAt: now,
      status: "unread",
      source: params.source,
      category: params.category,
      urgency: params.urgency === "high" ? "high" : "normal",
      name: params.name.trim().slice(0, 120),
      email: params.email.trim().slice(0, 160),
      company: params.company?.trim().slice(0, 120) || undefined,
      subject: params.subject.trim().slice(0, 160) || "Visitor Request via AI Assistant",
      message: params.message.trim().slice(0, 2500),
      preferredWindow: params.preferredWindow?.trim().slice(0, 180) || undefined,
      visitorTimezone: params.visitorTimezone?.trim().slice(0, 64) || undefined,
      conversationSnippet: (params.conversationSnippet ?? []).slice(-6),
      adminNote: "",
      replies: [],
      ip: params.ip,
      geo: params.geo,
      sessionId: params.sessionId,
      visitorId: params.visitorId,
    };

    store.relayMessages.push(relay);
    if (store.relayMessages.length > MAX_RELAY_MESSAGES) {
      store.relayMessages.splice(0, store.relayMessages.length - MAX_RELAY_MESSAGES);
    }
    return relay;
  });
}

export async function updatePrivateRelayMessage(params: {
  relayId: string;
  status?: PrivateRelayStatus;
  adminNote?: string;
}): Promise<PrivateRelayMessage | null> {
  return enqueueScheduleMutation((store) => {
    const msg = store.relayMessages.find((r) => r.id === params.relayId);
    if (!msg) return null;
    if (params.status) msg.status = params.status;
    if (typeof params.adminNote === "string") {
      msg.adminNote = params.adminNote.trim().slice(0, 800);
    }
    msg.updatedAt = Date.now();
    return msg;
  });
}

export async function appendRelayReplyLog(params: {
  relayId: string;
  body: string;
  delivery: PrivateRelayReplyLog["delivery"];
  sentBy: string;
}): Promise<PrivateRelayMessage | null> {
  return enqueueScheduleMutation((store) => {
    const msg = store.relayMessages.find((r) => r.id === params.relayId);
    if (!msg) return null;
    msg.replies.push({
      id: generateId("rep"),
      timestamp: Date.now(),
      body: params.body.trim().slice(0, 2000),
      delivery: params.delivery,
      sentBy: params.sentBy,
    });
    msg.status = "replied";
    msg.updatedAt = Date.now();
    return msg;
  });
}

export async function saveCalendlySyncState(
  state: CalendlySyncState
): Promise<CalendlySyncState> {
  return enqueueScheduleMutation((store) => {
    store.calendlySync = state;
    return store.calendlySync;
  });
}

export async function deleteBooking(bookingId: string): Promise<boolean> {
  return enqueueScheduleMutation((store) => {
    const idx = store.bookings.findIndex((b) => b.id === bookingId);
    if (idx === -1) return false;
    store.bookings.splice(idx, 1);
    return true;
  });
}

export async function deleteRelayMessage(relayId: string): Promise<boolean> {
  return enqueueScheduleMutation((store) => {
    const idx = store.relayMessages.findIndex((r) => r.id === relayId);
    if (idx === -1) return false;
    store.relayMessages.splice(idx, 1);
    return true;
  });
}
