export type AdminThemeMode = "system" | "light" | "dark";
export type AdminDarkSurface = "graphite" | "oled";
export type AdminAccentPreset = "cobalt" | "emerald" | "violet" | "amber";
export type ResolvedAdminTheme = "light" | "dark";

export interface AdminThemePreferences {
  mode: AdminThemeMode;
  surface: AdminDarkSurface;
  accent: AdminAccentPreset;
}

export const ADMIN_THEME_DEFAULTS: AdminThemePreferences = {
  mode: "system",
  surface: "graphite",
  accent: "cobalt",
};

export const ADMIN_THEME_STORAGE_KEYS = {
  mode: "ox_admin_theme",
  surface: "ox_admin_surface",
  accent: "ox_admin_accent",
} as const;

export const ADMIN_ACCENT_PRESETS: Array<{
  id: AdminAccentPreset;
  label: string;
  lightSwatch: string;
  darkSwatch: string;
}> = [
  {
    id: "cobalt",
    label: "Cobalt",
    lightSwatch: "#1D4ED8",
    darkSwatch: "#60A5FA",
  },
  {
    id: "emerald",
    label: "Emerald",
    lightSwatch: "#059669",
    darkSwatch: "#34D399",
  },
  {
    id: "violet",
    label: "Violet",
    lightSwatch: "#7C3AED",
    darkSwatch: "#A78BFA",
  },
  {
    id: "amber",
    label: "Amber",
    lightSwatch: "#D97706",
    darkSwatch: "#FBBF24",
  },
];

export function parseAdminThemeMode(val: unknown): AdminThemeMode {
  return val === "light" || val === "dark" || val === "system" ? val : "system";
}

export function parseAdminDarkSurface(val: unknown): AdminDarkSurface {
  return val === "oled" || val === "graphite" ? val : "graphite";
}

export function parseAdminAccentPreset(val: unknown): AdminAccentPreset {
  return val === "emerald" ||
    val === "violet" ||
    val === "amber" ||
    val === "cobalt"
    ? val
    : "cobalt";
}

export function resolveAdminTheme(
  mode: AdminThemeMode,
  systemPrefersDark: boolean
): ResolvedAdminTheme {
  if (mode === "light" || mode === "dark") return mode;
  return systemPrefersDark ? "dark" : "light";
}

export function nextAdminThemeMode(current: AdminThemeMode): AdminThemeMode {
  if (current === "system") return "light";
  if (current === "light") return "dark";
  return "system";
}

export function persistAdminThemeCookie(key: string, value: string): void {
  if (typeof document === "undefined") return;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  document.cookie = `${key}=${encodeURIComponent(value)}; Path=/admin; Max-Age=31536000; SameSite=Lax${secure}`;
}

export function applyAdminThemeToDocument(
  prefs: AdminThemePreferences,
  resolved: ResolvedAdminTheme
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-admin-active", "true");
  root.setAttribute("data-admin-mode", prefs.mode);
  root.setAttribute("data-admin-resolved", resolved);
  root.setAttribute("data-admin-surface", prefs.surface);
  root.setAttribute("data-admin-accent", prefs.accent);
}

export function clearAdminThemeFromDocument(): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.removeAttribute("data-admin-active");
  root.removeAttribute("data-admin-mode");
  root.removeAttribute("data-admin-resolved");
  root.removeAttribute("data-admin-surface");
  root.removeAttribute("data-admin-accent");
}

/**
 * Tiny synchronous pre-paint script executed on /admin SSR to apply resolved
 * dark/light/surface/accent attributes before first paint (eliminates flash).
 */
export function buildAdminThemeInitScript(
  ssrInitial: AdminThemePreferences
): string {
  const initialJson = JSON.stringify(ssrInitial);
  return `(function(){try{var d=document.documentElement;var s=${initialJson};var m=localStorage.getItem(${JSON.stringify(ADMIN_THEME_STORAGE_KEYS.mode)})||s.mode;var sf=localStorage.getItem(${JSON.stringify(ADMIN_THEME_STORAGE_KEYS.surface)})||s.surface;var ac=localStorage.getItem(${JSON.stringify(ADMIN_THEME_STORAGE_KEYS.accent)})||s.accent;if(m!=="light"&&m!=="dark"&&m!=="system")m="system";if(sf!=="oled"&&sf!=="graphite")sf="graphite";if(ac!=="cobalt"&&ac!=="emerald"&&ac!=="violet"&&ac!=="amber")ac="cobalt";var sys=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches;var r=m==="system"?(sys?"dark":"light"):m;d.setAttribute("data-admin-active","true");d.setAttribute("data-admin-mode",m);d.setAttribute("data-admin-resolved",r);d.setAttribute("data-admin-surface",sf);d.setAttribute("data-admin-accent",ac);}catch(e){}})();`;
}
