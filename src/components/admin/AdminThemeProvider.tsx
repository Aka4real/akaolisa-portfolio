"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  ADMIN_THEME_DEFAULTS,
  ADMIN_THEME_STORAGE_KEYS,
  applyAdminThemeToDocument,
  clearAdminThemeFromDocument,
  nextAdminThemeMode,
  parseAdminAccentPreset,
  parseAdminDarkSurface,
  parseAdminThemeMode,
  persistAdminThemeCookie,
  resolveAdminTheme,
  type AdminAccentPreset,
  type AdminDarkSurface,
  type AdminThemeMode,
  type AdminThemePreferences,
  type ResolvedAdminTheme,
} from "./adminTheme";

interface AdminThemeContextValue {
  mode: AdminThemeMode;
  surface: AdminDarkSurface;
  accent: AdminAccentPreset;
  resolvedTheme: ResolvedAdminTheme;
  systemPrefersDark: boolean;
  setMode: (mode: AdminThemeMode) => void;
  setSurface: (surface: AdminDarkSurface) => void;
  setAccent: (accent: AdminAccentPreset) => void;
  cycleMode: () => AdminThemeMode;
  resetDefaults: () => void;
}

const AdminThemeContext = createContext<AdminThemeContextValue>({
  mode: ADMIN_THEME_DEFAULTS.mode,
  surface: ADMIN_THEME_DEFAULTS.surface,
  accent: ADMIN_THEME_DEFAULTS.accent,
  resolvedTheme: "light",
  systemPrefersDark: false,
  setMode: () => {},
  setSurface: () => {},
  setAccent: () => {},
  cycleMode: () => "system",
  resetDefaults: () => {},
});

export function useAdminTheme() {
  return useContext(AdminThemeContext);
}

function subscribePrefersDark(callback: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getPrefersDarkSnapshot(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function getPrefersDarkServerSnapshot(): boolean {
  return false;
}

function readStoredString(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStoredString(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}

export function AdminThemeProvider({
  initialPrefs = ADMIN_THEME_DEFAULTS,
  children,
}: {
  initialPrefs?: AdminThemePreferences;
  children: ReactNode;
}) {
  const [prefs, setPrefs] = useState<AdminThemePreferences>(initialPrefs);
  const systemPrefersDark = useSyncExternalStore(
    subscribePrefersDark,
    getPrefersDarkSnapshot,
    getPrefersDarkServerSnapshot
  );

  // Sync any browser-local override and cross-tab updates without blocking SSR
  useEffect(() => {
    const storedMode = readStoredString(ADMIN_THEME_STORAGE_KEYS.mode);
    const storedSurface = readStoredString(ADMIN_THEME_STORAGE_KEYS.surface);
    const storedAccent = readStoredString(ADMIN_THEME_STORAGE_KEYS.accent);

    if (storedMode || storedSurface || storedAccent) {
      setPrefs((prev) => {
        const next: AdminThemePreferences = {
          mode: storedMode ? parseAdminThemeMode(storedMode) : prev.mode,
          surface: storedSurface
            ? parseAdminDarkSurface(storedSurface)
            : prev.surface,
          accent: storedAccent
            ? parseAdminAccentPreset(storedAccent)
            : prev.accent,
        };
        if (
          next.mode === prev.mode &&
          next.surface === prev.surface &&
          next.accent === prev.accent
        ) {
          return prev;
        }
        return next;
      });
    }

    const handleStorage = (e: StorageEvent) => {
      if (
        e.key !== ADMIN_THEME_STORAGE_KEYS.mode &&
        e.key !== ADMIN_THEME_STORAGE_KEYS.surface &&
        e.key !== ADMIN_THEME_STORAGE_KEYS.accent
      ) {
        return;
      }
      setPrefs((prev) => ({
        mode:
          e.key === ADMIN_THEME_STORAGE_KEYS.mode
            ? parseAdminThemeMode(e.newValue)
            : prev.mode,
        surface:
          e.key === ADMIN_THEME_STORAGE_KEYS.surface
            ? parseAdminDarkSurface(e.newValue)
            : prev.surface,
        accent:
          e.key === ADMIN_THEME_STORAGE_KEYS.accent
            ? parseAdminAccentPreset(e.newValue)
            : prev.accent,
      }));
    };

    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
      clearAdminThemeFromDocument();
    };
  }, []);

  const resolvedTheme = resolveAdminTheme(prefs.mode, systemPrefersDark);

  useEffect(() => {
    applyAdminThemeToDocument(prefs, resolvedTheme);
  }, [prefs, resolvedTheme]);

  const setMode = useCallback((mode: AdminThemeMode) => {
    const safeMode = parseAdminThemeMode(mode);
    setPrefs((prev) => ({ ...prev, mode: safeMode }));
    writeStoredString(ADMIN_THEME_STORAGE_KEYS.mode, safeMode);
    persistAdminThemeCookie(ADMIN_THEME_STORAGE_KEYS.mode, safeMode);
  }, []);

  const setSurface = useCallback((surface: AdminDarkSurface) => {
    const safeSurface = parseAdminDarkSurface(surface);
    setPrefs((prev) => ({ ...prev, surface: safeSurface }));
    writeStoredString(ADMIN_THEME_STORAGE_KEYS.surface, safeSurface);
    persistAdminThemeCookie(ADMIN_THEME_STORAGE_KEYS.surface, safeSurface);
  }, []);

  const setAccent = useCallback((accent: AdminAccentPreset) => {
    const safeAccent = parseAdminAccentPreset(accent);
    setPrefs((prev) => ({ ...prev, accent: safeAccent }));
    writeStoredString(ADMIN_THEME_STORAGE_KEYS.accent, safeAccent);
    persistAdminThemeCookie(ADMIN_THEME_STORAGE_KEYS.accent, safeAccent);
  }, []);

  const cycleMode = useCallback(() => {
    const next = nextAdminThemeMode(prefs.mode);
    setMode(next);
    return next;
  }, [prefs.mode, setMode]);

  const resetDefaults = useCallback(() => {
    setPrefs(ADMIN_THEME_DEFAULTS);
    writeStoredString(ADMIN_THEME_STORAGE_KEYS.mode, ADMIN_THEME_DEFAULTS.mode);
    writeStoredString(
      ADMIN_THEME_STORAGE_KEYS.surface,
      ADMIN_THEME_DEFAULTS.surface
    );
    writeStoredString(
      ADMIN_THEME_STORAGE_KEYS.accent,
      ADMIN_THEME_DEFAULTS.accent
    );
    persistAdminThemeCookie(
      ADMIN_THEME_STORAGE_KEYS.mode,
      ADMIN_THEME_DEFAULTS.mode
    );
    persistAdminThemeCookie(
      ADMIN_THEME_STORAGE_KEYS.surface,
      ADMIN_THEME_DEFAULTS.surface
    );
    persistAdminThemeCookie(
      ADMIN_THEME_STORAGE_KEYS.accent,
      ADMIN_THEME_DEFAULTS.accent
    );
  }, []);

  const value = useMemo<AdminThemeContextValue>(
    () => ({
      mode: prefs.mode,
      surface: prefs.surface,
      accent: prefs.accent,
      resolvedTheme,
      systemPrefersDark,
      setMode,
      setSurface,
      setAccent,
      cycleMode,
      resetDefaults,
    }),
    [
      prefs.mode,
      prefs.surface,
      prefs.accent,
      resolvedTheme,
      systemPrefersDark,
      setMode,
      setSurface,
      setAccent,
      cycleMode,
      resetDefaults,
    ]
  );

  return (
    <AdminThemeContext.Provider value={value}>
      {children}
    </AdminThemeContext.Provider>
  );
}
