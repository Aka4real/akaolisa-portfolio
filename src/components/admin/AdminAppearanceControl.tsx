"use client";

import { useSyncExternalStore } from "react";
import { Check, Desktop, Moon, Palette, Sun } from "@phosphor-icons/react";
import {
  ADMIN_ACCENT_PRESETS,
  type AdminDarkSurface,
  type AdminThemeMode,
} from "./adminTheme";
import { useAdminTheme } from "./AdminThemeProvider";

interface AdminAppearanceControlProps {
  variant?: "panel" | "compact";
  onChanged?: (summary: string) => void;
}

const MODE_OPTIONS: Array<{
  id: AdminThemeMode;
  label: string;
  icon: typeof Desktop;
}> = [
  { id: "system", label: "Auto", icon: Desktop },
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
];

const SURFACE_OPTIONS: Array<{
  id: AdminDarkSurface;
  label: string;
}> = [
  { id: "graphite", label: "Graphite" },
  { id: "oled", label: "OLED Black" },
];

function emptySubscribe() {
  return () => {};
}

export function AdminAppearanceControl({
  variant = "panel",
  onChanged,
}: AdminAppearanceControlProps) {
  const {
    mode,
    surface,
    accent,
    resolvedTheme,
    setMode,
    setSurface,
    setAccent,
  } = useAdminTheme();

  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  function handleModeSelect(nextMode: AdminThemeMode) {
    setMode(nextMode);
    if (onChanged) {
      const label =
        nextMode === "system"
          ? "Auto (System)"
          : nextMode === "dark"
            ? `Dark (${surface === "oled" ? "OLED" : "Graphite"})`
            : "Light";
      onChanged(`Admin theme set to ${label}`);
    }
  }

  function handleSurfaceSelect(nextSurface: AdminDarkSurface) {
    setSurface(nextSurface);
    if (resolvedTheme !== "dark") {
      setMode("dark");
    }
    if (onChanged) {
      onChanged(
        `Dark surface preset: ${nextSurface === "oled" ? "OLED Black" : "Graphite"}`
      );
    }
  }

  if (variant === "compact") {
    return (
      <div
        role="group"
        aria-label="Admin color theme"
        className="inline-flex items-center gap-0.5 rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5"
      >
        {MODE_OPTIONS.map((item) => {
          const Icon = item.icon;
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleModeSelect(item.id)}
              aria-pressed={active}
              className={`btn-press inline-flex items-center gap-1 rounded-[7px] px-2 py-1 font-mono text-[10.5px] font-medium transition-colors ${
                active
                  ? "bg-[var(--bg-inverse)] text-[var(--ink-inverse)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Icon size={12} weight={active ? "fill" : "bold"} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const resolvedLabel = !isHydrated
    ? mode.toUpperCase()
    : mode === "system"
      ? `AUTO · ${resolvedTheme.toUpperCase()}`
      : resolvedTheme === "dark"
        ? `DARK · ${surface === "oled" ? "OLED" : "GRAPHITE"}`
        : "LIGHT";

  return (
    <div className="rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
          <Palette size={12} weight="bold" className="text-[var(--accent)]" />
          Appearance
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[9.5px] font-medium text-[var(--ink-secondary)]">
          <span>{resolvedLabel}</span>
          <kbd className="hidden rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1 py-0.2 text-[8.5px] text-[var(--ink-muted)] lg:inline">
            T
          </kbd>
        </span>
      </div>

      {/* Mode Selector: Auto / Light / Dark */}
      <div
        role="group"
        aria-label="Admin theme mode"
        className="mt-2 grid grid-cols-3 gap-1 rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5"
      >
        {MODE_OPTIONS.map((item) => {
          const Icon = item.icon;
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleModeSelect(item.id)}
              aria-pressed={active}
              className={`btn-press inline-flex items-center justify-center gap-1 rounded-[5px] py-1 font-mono text-[10.5px] font-medium transition-colors ${
                active
                  ? "bg-[var(--bg-inverse)] text-[var(--ink-inverse)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <Icon size={12} weight={active ? "fill" : "bold"} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Dark Surface Preset: Graphite / OLED Black */}
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="shrink-0 font-mono text-[9.5px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">
          Surface
        </span>
        <div
          role="group"
          aria-label="Dark surface preset"
          className="grid flex-1 grid-cols-2 gap-1 rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5"
        >
          {SURFACE_OPTIONS.map((opt) => {
            const active = surface === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSurfaceSelect(opt.id)}
                aria-pressed={active}
                className={`btn-press rounded-[5px] px-1.5 py-1 font-mono text-[10px] font-medium transition-colors ${
                  active
                    ? resolvedTheme === "dark"
                      ? "bg-[var(--bg-inverse)] text-[var(--ink-inverse)]"
                      : "border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-deep)]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Accent Swatch Picker */}
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="shrink-0 font-mono text-[9.5px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">
          Accent
        </span>
        <div
          role="group"
          aria-label="Admin accent color"
          className="flex items-center gap-1.5"
        >
          {ADMIN_ACCENT_PRESETS.map((preset) => {
            const active = accent === preset.id;
            const swatchColor =
              isHydrated && resolvedTheme === "dark"
                ? preset.darkSwatch
                : preset.lightSwatch;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setAccent(preset.id);
                  onChanged?.(`Accent preset: ${preset.label}`);
                }}
                aria-label={`Accent ${preset.label}`}
                aria-pressed={active}
                title={preset.label}
                style={{ backgroundColor: swatchColor }}
                className={`btn-press relative flex h-5 w-5 items-center justify-center rounded-full border transition-transform ${
                  active
                    ? "scale-110 border-[var(--ink-primary)] ring-2 ring-[var(--accent-ring)]"
                    : "border-black/15 opacity-80 hover:opacity-100"
                }`}
              >
                {active && (
                  <Check
                    size={11}
                    weight="bold"
                    className={
                      isHydrated && resolvedTheme === "dark"
                        ? "text-[#0B0F17]"
                        : "text-white"
                    }
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
