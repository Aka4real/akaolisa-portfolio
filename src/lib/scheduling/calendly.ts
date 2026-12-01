import {
  getScheduleRelayStore,
  saveCalendlySyncState,
} from "./store";
import type {
  CalendlyBusyWindow,
  CalendlySyncState,
  ScheduleRelayStoreData,
} from "./types";

const CALENDLY_API_BASE = "https://api.calendly.com";
const SYNC_TTL_MS = 5 * 60 * 1000; // 5-minute TTL cache so chat stays fast
const FETCH_TIMEOUT_MS = 4500;

export function normalizeCalendlyUrl(raw?: string | null): string | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:") return null;
    if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
    // Strip trailing hash; keep pathname cleanly
    parsed.hash = "";
    return parsed.toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export function getEnvCalendlyUrl(): string | null {
  return normalizeCalendlyUrl(
    process.env.NEXT_PUBLIC_CALENDLY_URL ?? process.env.CALENDLY_URL ?? ""
  );
}

export function isCalendlyApiTokenConfigured(): boolean {
  return Boolean((process.env.CALENDLY_API_TOKEN ?? "").trim());
}

export function resolveEffectiveCalendlyUrl(store: ScheduleRelayStoreData): {
  url: string | null;
  source: "admin" | "env" | "calendly_api" | "none";
} {
  const adminUrl = normalizeCalendlyUrl(store.schedule.calendlyUrlOverride);
  if (adminUrl) return { url: adminUrl, source: "admin" };

  const envUrl = getEnvCalendlyUrl();
  if (envUrl) return { url: envUrl, source: "env" };

  const apiUrl = normalizeCalendlyUrl(store.calendlySync.schedulingUrlFromApi);
  if (apiUrl) return { url: apiUrl, source: "calendly_api" };

  return { url: null, source: "none" };
}

export function buildCalendlyEmbedUrl(baseUrl: string | null): string | null {
  const clean = normalizeCalendlyUrl(baseUrl);
  if (!clean) return null;
  try {
    const parsed = new URL(clean);
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim();
    if (siteUrl) {
      try {
        parsed.searchParams.set("embed_domain", new URL(siteUrl).hostname);
      } catch {
        // ignore invalid NEXT_PUBLIC_SITE_URL
      }
    }
    parsed.searchParams.set("embed_type", "Inline");
    parsed.searchParams.set("hide_gdpr_banner", "1");
    parsed.searchParams.set("background_color", "ffffff");
    parsed.searchParams.set("text_color", "0f141e");
    parsed.searchParams.set("primary_color", "1d4ed8");
    return parsed.toString();
  } catch {
    return clean;
  }
}

export function buildPrefilledCalendlyUrl(
  baseUrl: string | null,
  params: {
    name?: string;
    email?: string;
    notes?: string;
  }
): string | null {
  const clean = normalizeCalendlyUrl(baseUrl);
  if (!clean) return null;
  try {
    const parsed = new URL(clean);
    if (params.name?.trim()) {
      parsed.searchParams.set("name", params.name.trim().slice(0, 120));
    }
    if (params.email?.trim()) {
      parsed.searchParams.set("email", params.email.trim().slice(0, 160));
    }
    if (params.notes?.trim()) {
      parsed.searchParams.set("a1", params.notes.trim().slice(0, 300));
    }
    return parsed.toString();
  } catch {
    return clean;
  }
}

async function fetchCalendlyJson<T>(
  endpoint: string,
  token: string
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(endpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timeout);
    if (!res.ok) {
      throw new Error(`Calendly API HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }
}

interface CalendlyUserMeResponse {
  resource?: {
    uri?: string;
    name?: string;
    scheduling_url?: string;
  };
}

interface CalendlyBusyTimesResponse {
  collection?: Array<{
    start_time?: string;
    end_time?: string;
    type?: string;
  }>;
}

interface CalendlyEventsResponse {
  collection?: Array<{
    name?: string;
    start_time?: string;
    end_time?: string;
    status?: string;
  }>;
}

/**
 * Optionally syncs busy times & active scheduled events from Calendly REST API v2
 * when CALENDLY_API_TOKEN is configured. Uses a 5-minute TTL cache and fails soft.
 */
export async function syncCalendlyBusyTimes(options?: {
  force?: boolean;
}): Promise<CalendlySyncState> {
  const store = await getScheduleRelayStore();
  const token = (process.env.CALENDLY_API_TOKEN ?? "").trim();

  if (!token) {
    return store.calendlySync;
  }

  const now = Date.now();
  if (
    !options?.force &&
    store.calendlySync.lastSyncedAt &&
    now - store.calendlySync.lastSyncedAt < SYNC_TTL_MS
  ) {
    return store.calendlySync;
  }

  try {
    const me = await fetchCalendlyJson<CalendlyUserMeResponse>(
      `${CALENDLY_API_BASE}/users/me`,
      token
    );
    const userUri = me.resource?.uri;
    if (!userUri) {
      throw new Error("Calendly /users/me did not return a user URI");
    }

    const horizonDays = Math.min(28, Math.max(7, store.schedule.horizonDays));
    const windows: CalendlyBusyWindow[] = [];
    const seen = new Set<string>();

    const pushWindow = (win: CalendlyBusyWindow) => {
      const key = `${win.startIso}|${win.endIso}`;
      if (!seen.has(key)) {
        seen.add(key);
        windows.push(win);
      }
    };

    // Calendly caps user_busy_times queries to 7-day spans; fetch in 7-day chunks.
    const chunkCount = Math.ceil(horizonDays / 7);
    const busyPromises: Array<Promise<void>> = [];

    for (let i = 0; i < chunkCount; i++) {
      const chunkStart = new Date(now + i * 7 * 24 * 60 * 60 * 1000).toISOString();
      const chunkEnd = new Date(
        now + Math.min(horizonDays, (i + 1) * 7) * 24 * 60 * 60 * 1000
      ).toISOString();

      const busyUrl = `${CALENDLY_API_BASE}/user_busy_times?user=${encodeURIComponent(
        userUri
      )}&start_time=${encodeURIComponent(chunkStart)}&end_time=${encodeURIComponent(
        chunkEnd
      )}`;

      busyPromises.push(
        fetchCalendlyJson<CalendlyBusyTimesResponse>(busyUrl, token)
          .then((resp) => {
            for (const item of resp.collection ?? []) {
              if (item.start_time && item.end_time) {
                pushWindow({
                  startIso: item.start_time,
                  endIso: item.end_time,
                  source: "calendly_busy",
                  label: item.type || "Calendly Busy",
                });
              }
            }
          })
          .catch(() => {
            // Free plans or partial calendar scopes may not allow user_busy_times; rely on scheduled_events below
          })
      );
    }

    const minStart = new Date(now).toISOString();
    const maxStart = new Date(now + horizonDays * 24 * 60 * 60 * 1000).toISOString();
    const eventsUrl = `${CALENDLY_API_BASE}/scheduled_events?user=${encodeURIComponent(
      userUri
    )}&status=active&min_start_time=${encodeURIComponent(
      minStart
    )}&max_start_time=${encodeURIComponent(maxStart)}&count=100`;

    const eventsPromise = fetchCalendlyJson<CalendlyEventsResponse>(
      eventsUrl,
      token
    ).then((resp) => {
      for (const ev of resp.collection ?? []) {
        if (ev.start_time && ev.end_time) {
          pushWindow({
            startIso: ev.start_time,
            endIso: ev.end_time,
            source: "calendly_event",
            label: ev.name || "Calendly Event",
          });
        }
      }
    });

    await Promise.allSettled([...busyPromises, eventsPromise]);

    windows.sort((a, b) => Date.parse(a.startIso) - Date.parse(b.startIso));

    const nextState: CalendlySyncState = {
      lastSyncedAt: Date.now(),
      lastError: null,
      userUri,
      userName: me.resource?.name,
      schedulingUrlFromApi: normalizeCalendlyUrl(me.resource?.scheduling_url) ?? undefined,
      busyWindows: windows,
    };

    return await saveCalendlySyncState(nextState);
  } catch (err) {
    const errorState: CalendlySyncState = {
      ...store.calendlySync,
      lastError:
        err instanceof Error
          ? err.message.slice(0, 180)
          : "Calendly sync failed",
    };
    return await saveCalendlySyncState(errorState);
  }
}
