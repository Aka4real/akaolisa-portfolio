"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowsClockwise,
  ArrowSquareOut,
  CalendarCheck,
  ChartBar,
  EnvelopeSimple,
  FilePdf,
  FadersHorizontal,
  GlobeHemisphereWest,
  Heartbeat,
  List,
  Pulse,
  SignOut,
  Sparkle,
  SquaresFour,
  TerminalWindow,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { PROFILE } from "@/data/profile";
import type { AdminScheduleRelaySnapshot } from "@/lib/scheduling/types";
import type {
  AdminDashboardSnapshot,
  TimeRangeKey,
  TrafficFilterKey,
} from "@/lib/telemetry/types";
import {
  AdminLoginView,
  type AdminAuthStatusPayload,
} from "./AdminLoginView";
import { AdminAppearanceControl } from "./AdminAppearanceControl";
import { useAdminTheme } from "./AdminThemeProvider";
import { IpForensicDrawer } from "./IpForensicDrawer";
import { OverviewView } from "./views/OverviewView";
import { IpIntelligenceView } from "./views/IpIntelligenceView";
import { ResumeAnalyticsView } from "./views/ResumeAnalyticsView";
import { AiRoutingView } from "./views/AiRoutingView";
import { TrafficAndRumView } from "./views/TrafficAndRumView";
import { LogsAndErrorsView } from "./views/LogsAndErrorsView";
import { HealthAndInfraView } from "./views/HealthAndInfraView";
import { InquiriesAndOpsView } from "./views/InquiriesAndOpsView";
import {
  ScheduleAndRelayView,
  type AdminScheduleActionResponse,
} from "./views/ScheduleAndRelayView";
import { formatDateTime } from "./adminFormat";

type AdminTabId =
  | "overview"
  | "schedule"
  | "ips"
  | "resume"
  | "ai"
  | "traffic"
  | "logs"
  | "health"
  | "ops";

const TIME_RANGES: Array<{ key: TimeRangeKey; label: string }> = [
  { key: "15m", label: "15m" },
  { key: "24h", label: "24h" },
  { key: "7d", label: "7d" },
  { key: "30d", label: "30d" },
  { key: "all", label: "All" },
];

const POLL_OPTIONS = [
  { ms: 3000, label: "Live 3s" },
  { ms: 10000, label: "10s" },
  { ms: 30000, label: "30s" },
  { ms: 0, label: "Paused" },
];

export function AdminDashboard() {
  const {
    resolvedTheme,
    surface,
    accent,
    cycleMode,
  } = useAdminTheme();

  const [authStatus, setAuthStatus] = useState<AdminAuthStatusPayload | null>(
    null
  );
  const [authLoading, setAuthLoading] = useState(true);

  const [snapshot, setSnapshot] = useState<AdminDashboardSnapshot | null>(null);
  const [scheduleSnapshot, setScheduleSnapshot] =
    useState<AdminScheduleRelaySnapshot | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTabId>("overview");
  const [range, setRange] = useState<TimeRangeKey>("24h");
  const [traffic, setTraffic] = useState<TrafficFilterKey>("all");
  const [excludeOwner, setExcludeOwner] = useState(false);
  const [pollIntervalMs, setPollIntervalMs] = useState<number>(10000);

  // Mobile-first chrome drawers
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [selectedIp, setSelectedIp] = useState<string | null>(null);
  const [probingHealth, setProbingHealth] = useState(false);
  const [toast, setToast] = useState<{
    text: string;
    tone: "info" | "success" | "error";
  } | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (text: string, tone: "info" | "success" | "error" = "success") => {
      setToast({ text, tone });
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 3600);
    },
    []
  );

  const loadAuthStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/auth", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as AdminAuthStatusPayload;
        setAuthStatus(data);
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAuthStatus();
  }, [loadAuthStatus]);

  const fetchScheduleSnapshot = useCallback(
    async (opts?: { fresh?: boolean; silent?: boolean }) => {
      if (!authStatus?.authenticated) return;
      if (!opts?.silent) setScheduleLoading(true);
      try {
        const url = opts?.fresh
          ? "/api/admin/schedule?fresh=1"
          : "/api/admin/schedule";
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as AdminScheduleRelaySnapshot;
          setScheduleSnapshot(data);
        }
      } catch {
        // Keep last schedule snapshot on transient failure
      } finally {
        if (!opts?.silent) setScheduleLoading(false);
      }
    },
    [authStatus?.authenticated]
  );

  const fetchSnapshot = useCallback(
    async (opts?: { fresh?: boolean; silent?: boolean }) => {
      if (!authStatus?.authenticated) return;
      if (!opts?.silent) setFetching(true);

      try {
        const params = new URLSearchParams({
          range,
          traffic,
          excludeOwner: excludeOwner ? "1" : "0",
        });
        if (opts?.fresh) params.set("fresh", "1");

        const [res] = await Promise.all([
          fetch(`/api/admin/overview?${params.toString()}`, {
            cache: "no-store",
          }),
          fetchScheduleSnapshot({ fresh: opts?.fresh, silent: opts?.silent }),
        ]);

        if (res.status === 401 || res.status === 503) {
          await loadAuthStatus();
          return;
        }

        if (!res.ok) {
          throw new Error(`Telemetry API returned HTTP ${res.status}`);
        }

        const data = (await res.json()) as AdminDashboardSnapshot;
        setSnapshot(data);
        setFetchError(null);
      } catch (err) {
        setFetchError(
          err instanceof Error ? err.message : "Unable to sync telemetry"
        );
      } finally {
        if (!opts?.silent) setFetching(false);
      }
    },
    [
      authStatus?.authenticated,
      range,
      traffic,
      excludeOwner,
      loadAuthStatus,
      fetchScheduleSnapshot,
    ]
  );

  // Initial & filter-driven load
  useEffect(() => {
    if (authStatus?.authenticated) {
      fetchSnapshot({ fresh: true });
    }
  }, [authStatus?.authenticated, fetchSnapshot]);

  // Live auto-refresh loop
  useEffect(() => {
    if (!authStatus?.authenticated || pollIntervalMs <= 0) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchSnapshot({ silent: true });
      }
    }, pollIntervalMs);
    return () => window.clearInterval(id);
  }, [authStatus?.authenticated, pollIntervalMs, fetchSnapshot]);

  // Lock body scroll while mobile workspace drawer is open
  useEffect(() => {
    if (!mobileNavOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileNavOpen]);

  // Keyboard shortcuts (R = refresh, T = cycle theme, 1-9 = switch workspace)
  useEffect(() => {
    const tabOrder: AdminTabId[] = [
      "overview",
      "schedule",
      "ips",
      "resume",
      "ai",
      "traffic",
      "logs",
      "health",
      "ops",
    ];
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key.toLowerCase() === "t") {
        e.preventDefault();
        const nextMode = cycleMode();
        if (authStatus?.authenticated) {
          const label =
            nextMode === "system"
              ? "Auto (System)"
              : nextMode === "dark"
                ? `Dark (${surface === "oled" ? "OLED Black" : "Graphite"})`
                : "Light";
          showToast(`Appearance: ${label}`, "info");
        }
        return;
      }

      if (!authStatus?.authenticated) return;

      if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        fetchSnapshot({ fresh: true });
        showToast("Telemetry & schedule synced", "info");
        return;
      }

      const num = Number.parseInt(e.key, 10);
      if (num >= 1 && num <= tabOrder.length) {
        e.preventDefault();
        setActiveTab(tabOrder[num - 1]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [authStatus?.authenticated, cycleMode, fetchSnapshot, showToast, surface]);

  const runHealthProbe = useCallback(
    async (probeGemini = false) => {
      setProbingHealth(true);
      try {
        const res = await fetch("/api/admin/health", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ probeGemini }),
        });
        if (!res.ok) throw new Error("Health probe failed");
        await fetchSnapshot({ fresh: true });
        showToast(
          probeGemini
            ? "Completed live route + Gemini model chain probe"
            : "Completed live route & asset health probe",
          "success"
        );
      } catch {
        showToast("Health probe encountered a network error", "error");
      } finally {
        setProbingHealth(false);
      }
    },
    [fetchSnapshot, showToast]
  );

  const runAdminAction = useCallback(
    async (payload: Record<string, unknown>, successMsg: string) => {
      try {
        const res = await fetch("/api/admin/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(errBody.error || "Action failed");
        }
        await fetchSnapshot({ fresh: true });
        showToast(successMsg, "success");
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : "Action failed",
          "error"
        );
      }
    },
    [fetchSnapshot, showToast]
  );

  const runScheduleAction = useCallback(
    async (
      payload: Record<string, unknown>,
      successMsg: string
    ): Promise<AdminScheduleActionResponse | null> => {
      try {
        const res = await fetch("/api/admin/schedule", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const body = (await res
          .json()
          .catch(() => ({}))) as AdminScheduleActionResponse;
        if (!res.ok) {
          throw new Error(body.error || "Schedule action failed");
        }
        if (body.snapshot) {
          setScheduleSnapshot(body.snapshot);
        }
        await fetchSnapshot({ fresh: true, silent: true });
        showToast(successMsg, "success");
        return body;
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : "Schedule action failed",
          "error"
        );
        return null;
      }
    },
    [fetchSnapshot, showToast]
  );

  async function handleSignOut() {
    setMobileNavOpen(false);
    await fetch("/api/admin/auth", { method: "DELETE" });
    setSnapshot(null);
    setScheduleSnapshot(null);
    await loadAuthStatus();
  }

  function selectTab(next: AdminTabId) {
    setActiveTab(next);
    setMobileNavOpen(false);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  if (authLoading || !authStatus) {
    return (
      <div
        data-admin-resolved={resolvedTheme}
        data-admin-surface={surface}
        data-admin-accent={accent}
        className="admin-theme-root flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] font-mono text-xs text-[var(--ink-muted)]"
      >
        Initializing OXAKALABS Mission Control...
      </div>
    );
  }

  if (!authStatus.authenticated) {
    return (
      <AdminLoginView
        authStatus={authStatus}
        onAuthenticated={loadAuthStatus}
      />
    );
  }

  const pendingScheduleCount =
    scheduleSnapshot?.counts.pendingBookings ??
    snapshot?.kpis.schedulePendingBookings ??
    0;
  const unreadRelayCount =
    scheduleSnapshot?.counts.unreadRelays ??
    snapshot?.kpis.scheduleUnreadRelays ??
    0;
  const scheduleAttentionTotal = pendingScheduleCount + unreadRelayCount;

  const navItems: Array<{
    id: AdminTabId;
    label: string;
    shortLabel: string;
    icon: typeof Pulse;
    badge?: string | number;
    badgeTone?: "positive" | "accent" | "warning" | "danger";
  }> = [
    {
      id: "overview",
      label: "Overview & Live",
      shortLabel: "Live",
      icon: Pulse,
      badge: snapshot?.kpis.activeNow
        ? `${snapshot.kpis.activeNow} live`
        : undefined,
      badgeTone: "positive",
    },
    {
      id: "schedule",
      label: "Schedule & Relay",
      shortLabel: "Schedule",
      icon: CalendarCheck,
      badge: scheduleAttentionTotal > 0 ? scheduleAttentionTotal : undefined,
      badgeTone: pendingScheduleCount > 0 ? "warning" : "accent",
    },
    {
      id: "ips",
      label: "IP Intelligence",
      shortLabel: "IPs",
      icon: GlobeHemisphereWest,
      badge: snapshot?.kpis.uniqueIps ?? 0,
    },
    {
      id: "resume",
      label: "Resume Funnel",
      shortLabel: "Resume",
      icon: FilePdf,
      badge: snapshot
        ? `${snapshot.kpis.resumeViews}/${snapshot.kpis.resumeDownloads}`
        : undefined,
      badgeTone: snapshot?.kpis.activeViewingResumeNow ? "positive" : "accent",
    },
    {
      id: "ai",
      label: "AI & Gemini Routing",
      shortLabel: "AI",
      icon: Sparkle,
      badge: snapshot?.aiRouting.isCurrentlyFailedOver
        ? "FAILOVER"
        : snapshot?.aiRouting.activeRoutedMode === "gemini"
          ? "LIVE"
          : "INDEX",
      badgeTone: snapshot?.aiRouting.isCurrentlyFailedOver
        ? "warning"
        : snapshot?.aiRouting.activeRoutedMode === "gemini"
          ? "positive"
          : undefined,
    },
    {
      id: "traffic",
      label: "Pages, Geo & RUM",
      shortLabel: "Traffic",
      icon: ChartBar,
    },
    {
      id: "logs",
      label: "Logs & Errors",
      shortLabel: "Logs",
      icon: TerminalWindow,
      badge: snapshot?.kpis.errorCount ? snapshot.kpis.errorCount : undefined,
      badgeTone: "danger",
    },
    {
      id: "health",
      label: "Health & Infra",
      shortLabel: "Health",
      icon: Heartbeat,
      badge: snapshot ? `${snapshot.kpis.healthScore}%` : undefined,
      badgeTone:
        snapshot?.kpis.healthStatus === "operational"
          ? "positive"
          : snapshot?.kpis.healthStatus === "degraded"
            ? "warning"
            : "danger",
    },
    {
      id: "ops",
      label: "Inquiries & Ops",
      shortLabel: "Ops",
      icon: EnvelopeSimple,
      badge: snapshot?.kpis.contactUnreadCount || undefined,
      badgeTone: "accent",
    },
  ];

  const badgeClass = (tone?: "positive" | "accent" | "warning" | "danger") => {
    if (tone === "positive") {
      return "border-[var(--status-positive-border)] bg-[var(--status-positive-bg)] text-[var(--status-positive)]";
    }
    if (tone === "accent") {
      return "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-deep)]";
    }
    if (tone === "warning") {
      return "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]";
    }
    if (tone === "danger") {
      return "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]";
    }
    return "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]";
  };

  const activeNavItem = navItems.find((n) => n.id === activeTab);
  const hasCustomFilterActive = traffic !== "all" || excludeOwner;
  const secondaryTabs: AdminTabId[] = [
    "resume",
    "traffic",
    "logs",
    "health",
    "ops",
  ];
  const isSecondaryTabActive = secondaryTabs.includes(activeTab);
  const secondaryAlertCount =
    (snapshot?.kpis.errorCount ?? 0) + (snapshot?.kpis.contactUnreadCount ?? 0);

  return (
    <div
      data-admin-resolved={resolvedTheme}
      data-admin-surface={surface}
      data-admin-accent={accent}
      className="admin-theme-root flex min-h-dvh w-full max-w-full overflow-x-clip bg-[var(--bg-canvas)] text-[var(--ink-primary)]"
    >
      {/* Desktop Sticky Left Telemetry Rail */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:flex">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[var(--bg-inverse)] font-mono text-xs font-semibold text-[var(--ink-inverse)]">
              {PROFILE.monogram}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold tracking-[0.05em] text-[var(--ink-primary)]">
                OXAKALABS ADMIN
              </p>
              <p className="truncate font-mono text-[10px] text-[var(--ink-muted)]">
                Telemetry Command
              </p>
            </div>
          </div>
        </div>

        <nav
          aria-label="Admin workspaces"
          className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`btn-press flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                  active
                    ? "bg-[var(--bg-inverse)] text-[var(--ink-inverse)]"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    size={15}
                    weight={active ? "fill" : "bold"}
                    className="shrink-0"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold tabular-nums ${
                      active
                        ? "border-[var(--ink-inverse)]/25 bg-[var(--ink-inverse)]/15 text-[var(--ink-inverse)]"
                        : badgeClass(item.badgeTone)
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Live Sidebar Status + Appearance Setup Footer */}
        <div className="shrink-0 space-y-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-3 text-xs">
          <AdminAppearanceControl
            variant="panel"
            onChanged={(msg) => showToast(msg, "info")}
          />

          {snapshot && (
            <div className="rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                Active AI Route
              </span>
              <p className="mt-0.5 truncate font-mono text-[11px] font-semibold text-[var(--ink-primary)]">
                {snapshot.aiRouting.activeRoutedModel}
              </p>
              <p className="mt-1 truncate font-mono text-[10px] text-[var(--ink-muted)]">
                Store: {snapshot.storage.driver}
              </p>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-press inline-flex flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink-primary)] hover:border-[var(--accent)]"
            >
              Portfolio
              <ArrowSquareOut size={12} weight="bold" />
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out of Admin"
              className="btn-press inline-flex items-center justify-center gap-1 rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink-secondary)] hover:border-[var(--status-danger-border)] hover:text-[var(--status-danger)]"
            >
              <SignOut size={13} weight="bold" />
              Exit
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Mobile-First + Full Desktop Top Control Chrome */}
        <header className="chrome-glass sticky top-0 z-30 border-b border-[var(--border-hairline)]">
          {/* Primary Bar */}
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-5 lg:flex-wrap lg:gap-3 lg:px-6 lg:py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {/* Mobile/Tablet Workspace Drawer Trigger */}
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open workspace menu"
                className="btn-press relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] lg:hidden"
              >
                <List size={17} weight="bold" />
                {(scheduleAttentionTotal > 0 || secondaryAlertCount > 0) && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--accent)]"
                  />
                )}
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate font-display text-[15px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)] sm:text-base lg:text-lg">
                    {activeNavItem?.label}
                  </h1>
                  {pollIntervalMs > 0 && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--status-positive-border)] bg-[var(--status-positive-bg)] px-2 py-0.5 font-mono text-[9.5px] font-medium text-[var(--status-positive)] sm:text-[10px]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-positive)]" />
                      LIVE
                    </span>
                  )}
                </div>
                {snapshot && (
                  <p className="hidden truncate font-mono text-[10.5px] tabular-nums text-[var(--ink-muted)] sm:block">
                    Synced {formatDateTime(snapshot.generatedAt)} ·{" "}
                    {authStatus.username} ({snapshot.viewerIp})
                  </p>
                )}
              </div>
            </div>

            {/* Mobile/Tablet Compact Action Buttons (Expandable Filters + Sync) */}
            <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((prev) => !prev)}
                aria-expanded={mobileFiltersOpen}
                aria-label="Toggle telemetry filters"
                className={`btn-press relative inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 font-mono text-[11px] font-medium ${
                  mobileFiltersOpen || hasCustomFilterActive
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-deep)]"
                    : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
                }`}
              >
                <FadersHorizontal size={14} weight="bold" />
                <span className="uppercase">{range}</span>
                {hasCustomFilterActive && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => fetchSnapshot({ fresh: true })}
                aria-label="Sync telemetry"
                className="btn-press inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
              >
                <ArrowsClockwise
                  size={15}
                  weight="bold"
                  className={fetching ? "animate-spin" : ""}
                />
              </button>
            </div>

            {/* Desktop Full Filter & Sync Controls */}
            <div className="hidden flex-wrap items-center gap-2 lg:flex">
              <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5">
                {TIME_RANGES.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => setRange(r.key)}
                    className={`rounded-[7px] px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                      range === r.key
                        ? "bg-[var(--bg-inverse)] text-[var(--ink-inverse)]"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <select
                aria-label="Traffic class filter"
                value={traffic}
                onChange={(e) => setTraffic(e.target.value as TrafficFilterKey)}
                className="rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink-primary)]"
              >
                <option value="all">Traffic: All</option>
                <option value="human">Humans Only</option>
                <option value="bot">Bots / Crawlers</option>
              </select>

              <button
                type="button"
                onClick={() => setExcludeOwner((prev) => !prev)}
                className={`btn-press rounded-[var(--radius-sm)] border px-2.5 py-1.5 font-mono text-[11px] ${
                  excludeOwner
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent-deep)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                }`}
              >
                {excludeOwner ? "Owner Hidden" : "Hide Owner"}
              </button>

              <select
                aria-label="Auto-refresh interval"
                value={pollIntervalMs}
                onChange={(e) => setPollIntervalMs(Number(e.target.value))}
                className="rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink-secondary)]"
              >
                {POLL_OPTIONS.map((p) => (
                  <option key={p.ms} value={p.ms}>
                    {p.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => fetchSnapshot({ fresh: true })}
                title="Refresh telemetry (R)"
                className="btn-press inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-deep)]"
              >
                <ArrowsClockwise
                  size={13}
                  weight="bold"
                  className={fetching ? "animate-spin" : ""}
                />
                Sync
              </button>
            </div>
          </div>

          {/* Collapsible Mobile/Tablet Filter Tray (zero vertical bloat when closed) */}
          {mobileFiltersOpen && (
            <div className="space-y-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-3 py-3 sm:px-5 lg:hidden">
              <div className="grid grid-cols-5 gap-1 rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
                {TIME_RANGES.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => setRange(r.key)}
                    className={`rounded-[6px] py-1.5 font-mono text-[11px] font-medium transition-colors ${
                      range === r.key
                        ? "bg-[var(--bg-inverse)] text-[var(--ink-inverse)]"
                        : "text-[var(--ink-secondary)]"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <select
                  aria-label="Traffic class filter"
                  value={traffic}
                  onChange={(e) =>
                    setTraffic(e.target.value as TrafficFilterKey)
                  }
                  className="w-full rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 font-mono text-[11px] text-[var(--ink-primary)]"
                >
                  <option value="all">Traffic: All</option>
                  <option value="human">Humans Only</option>
                  <option value="bot">Bots / Crawlers</option>
                </select>

                <select
                  aria-label="Auto-refresh interval"
                  value={pollIntervalMs}
                  onChange={(e) => setPollIntervalMs(Number(e.target.value))}
                  className="w-full rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 font-mono text-[11px] text-[var(--ink-primary)]"
                >
                  {POLL_OPTIONS.map((p) => (
                    <option key={p.ms} value={p.ms}>
                      Poll: {p.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setExcludeOwner((prev) => !prev)}
                  className={`btn-press col-span-2 rounded-[var(--radius-sm)] border px-3 py-2 font-mono text-[11px] font-medium sm:col-span-1 ${
                    excludeOwner
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-deep)]"
                      : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                  }`}
                >
                  {excludeOwner ? "Owner IP Hidden" : "Hide Owner IP"}
                </button>
              </div>

              {snapshot && (
                <p className="font-mono text-[10px] tabular-nums text-[var(--ink-muted)]">
                  Synced {formatDateTime(snapshot.generatedAt)} ·{" "}
                  {authStatus.username} ({snapshot.viewerIp})
                </p>
              )}
            </div>
          )}
        </header>

        {/* Main Workspace Canvas */}
        <main className="mx-auto w-full min-w-0 max-w-[1440px] flex-1 space-y-4 px-3 py-4 pb-24 sm:space-y-5 sm:px-5 sm:py-5 lg:px-6 lg:pb-8">
          {/* Security / Storage Advisories */}
          {authStatus.config.devFallbackActive && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3.5 py-2.5 text-xs text-[var(--status-warning)]">
              <span className="flex items-start gap-2">
                <WarningCircle
                  size={15}
                  weight="bold"
                  className="mt-0.5 shrink-0"
                />
                <span>
                  Local dev auth fallback active. Set{" "}
                  <code className="font-mono font-semibold">ADMIN_PASSWORD</code>{" "}
                  &amp;{" "}
                  <code className="font-mono font-semibold">
                    ADMIN_SESSION_SECRET
                  </code>{" "}
                  before production deployment.
                </span>
              </span>
            </div>
          )}

          {fetchError && (
            <div className="rounded-[var(--radius-sm)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-xs text-[var(--status-danger)]">
              {fetchError}
            </div>
          )}

          {!snapshot ? (
            <div className="py-16 text-center font-mono text-xs text-[var(--ink-muted)]">
              Loading telemetry snapshot...
            </div>
          ) : (
            <>
              {activeTab === "overview" && (
                <OverviewView
                  data={snapshot}
                  onSelectIp={setSelectedIp}
                  onNavigateTab={(t) => selectTab(t as AdminTabId)}
                  onRunHealthProbe={runHealthProbe}
                  probingHealth={probingHealth}
                />
              )}
              {activeTab === "schedule" && (
                <ScheduleAndRelayView
                  data={scheduleSnapshot}
                  loading={scheduleLoading}
                  onSelectIp={setSelectedIp}
                  onScheduleAction={runScheduleAction}
                />
              )}
              {activeTab === "ips" && (
                <IpIntelligenceView
                  data={snapshot}
                  onSelectIp={setSelectedIp}
                  onQuickAction={runAdminAction}
                />
              )}
              {activeTab === "resume" && (
                <ResumeAnalyticsView
                  data={snapshot}
                  onSelectIp={setSelectedIp}
                />
              )}
              {activeTab === "ai" && (
                <AiRoutingView
                  data={snapshot}
                  onSelectIp={setSelectedIp}
                  onRunGeminiProbe={() => runHealthProbe(true)}
                  probingGemini={probingHealth}
                  onSaveOverride={runAdminAction}
                />
              )}
              {activeTab === "traffic" && <TrafficAndRumView data={snapshot} />}
              {activeTab === "logs" && (
                <LogsAndErrorsView
                  data={snapshot}
                  onSelectIp={setSelectedIp}
                />
              )}
              {activeTab === "health" && (
                <HealthAndInfraView
                  data={snapshot}
                  onRunHealthProbe={runHealthProbe}
                  probingHealth={probingHealth}
                />
              )}
              {activeTab === "ops" && (
                <InquiriesAndOpsView
                  data={snapshot}
                  onSelectIp={setSelectedIp}
                  onAction={runAdminAction}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile / Tablet Floating Bottom Dock (4 Grouped + 1 Standalone) */}
      <nav
        aria-label="Mobile quick workspaces"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] z-30 px-3 sm:px-5 lg:hidden"
      >
        <div className="mx-auto flex max-w-md items-stretch gap-2.5">
          {/* Primary 4-Workspace Floating Pill Group */}
          <div className="chrome-surface pointer-events-auto grid flex-1 grid-cols-4 gap-1 rounded-full border border-[var(--border-strong)] p-1 shadow-[inset_0_1px_0_var(--chrome-specular),var(--shadow-float)]">
            {(
              [
                {
                  id: "overview" as const,
                  label: "Live",
                  icon: Pulse,
                  dot: Boolean(snapshot?.kpis.activeNow),
                  dotColor: "bg-[var(--status-positive)]",
                },
                {
                  id: "schedule" as const,
                  label: "Schedule",
                  icon: CalendarCheck,
                  count: scheduleAttentionTotal,
                },
                {
                  id: "ips" as const,
                  label: "IPs",
                  icon: GlobeHemisphereWest,
                },
                {
                  id: "ai" as const,
                  label: "AI",
                  icon: Sparkle,
                  dot: Boolean(snapshot?.aiRouting.isCurrentlyFailedOver),
                  dotColor: "bg-[var(--status-warning)]",
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`btn-press relative flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[10.5px] font-medium transition-colors ${
                    active
                      ? "bg-[var(--bg-inverse)] text-[var(--ink-inverse)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  <span className="relative">
                    <Icon size={17} weight={active ? "fill" : "bold"} />
                    {"count" in item && item.count > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-solid)] px-1 font-mono text-[9px] font-bold text-white">
                        {item.count > 9 ? "9+" : item.count}
                      </span>
                    )}
                    {"dot" in item && item.dot && (
                      <span
                        className={`absolute -top-0.5 -right-1 h-2 w-2 rounded-full ${item.dotColor}`}
                      />
                    )}
                  </span>
                  <span className="truncate font-mono text-[10px]">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Standalone 5th Dock Pod (Tools) */}
          <div className="chrome-surface pointer-events-auto flex shrink-0 rounded-full border border-[var(--border-strong)] p-1 shadow-[inset_0_1px_0_var(--chrome-specular),var(--shadow-float)]">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className={`btn-press relative flex w-[62px] flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1.5 text-[10.5px] font-medium transition-colors sm:w-[72px] ${
                isSecondaryTabActive
                  ? "bg-[var(--accent-soft)] text-[var(--accent-deep)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <span className="relative">
                <SquaresFour
                  size={17}
                  weight={isSecondaryTabActive ? "fill" : "bold"}
                />
                {secondaryAlertCount > 0 && (
                  <span className="absolute -top-1 -right-1.5 h-2 w-2 rounded-full bg-[var(--status-danger)]" />
                )}
              </span>
              <span className="truncate font-mono text-[10px]">Tools</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile / Tablet Slide-Over Workspace & Quick-Tools Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin workspace navigation"
        >
          <div
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-[var(--scrim-drawer)] backdrop-blur-[var(--blur-scrim)]"
            aria-hidden="true"
          />

          <aside className="relative z-10 flex h-dvh w-[min(86vw,320px)] flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)]">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[var(--bg-inverse)] font-mono text-[11px] font-semibold text-[var(--ink-inverse)]">
                  {PROFILE.monogram}
                </span>
                <div>
                  <p className="text-xs font-semibold tracking-[0.05em] text-[var(--ink-primary)]">
                    OXAKALABS ADMIN
                  </p>
                  <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                    {authStatus.username} · {snapshot?.viewerIp ?? "—"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close menu"
                className="btn-press inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]"
              >
                <X size={15} weight="bold" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
              <nav aria-label="All admin workspaces" className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectTab(item.id)}
                      className={`btn-press flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-3 py-2.5 text-left text-xs font-medium ${
                        active
                          ? "bg-[var(--bg-inverse)] text-[var(--ink-inverse)]"
                          : "text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          size={16}
                          weight={active ? "fill" : "bold"}
                          className="shrink-0"
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span
                          className={`shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold tabular-nums ${
                            active
                              ? "border-[var(--ink-inverse)]/25 bg-[var(--ink-inverse)]/15 text-[var(--ink-inverse)]"
                              : badgeClass(item.badgeTone)
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="border-t border-[var(--border-hairline)] pt-3">
                <AdminAppearanceControl
                  variant="panel"
                  onChanged={(msg) => showToast(msg, "info")}
                />
              </div>
            </div>

            <div className="shrink-0 space-y-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 p-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] text-xs">
              {snapshot && (
                <div className="rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9.5px] uppercase text-[var(--ink-muted)]">
                      Active AI Route
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-[var(--status-positive)]">
                      {snapshot.kpis.healthScore}% Health
                    </span>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px] font-semibold text-[var(--ink-primary)]">
                    {snapshot.aiRouting.activeRoutedModel}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[10px] text-[var(--ink-muted)]">
                    Store: {snapshot.storage.driver}
                  </p>
                </div>
              )}

              <button
                type="button"
                disabled={probingHealth}
                onClick={() => {
                  setMobileNavOpen(false);
                  runHealthProbe(true);
                }}
                className="btn-press flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-xs)] border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 font-mono text-[11px] font-medium text-[var(--accent-deep)] disabled:opacity-50"
              >
                <Heartbeat size={13} weight="bold" />
                {probingHealth ? "Probing System..." : "Run Live Health Probe"}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-press inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 font-mono text-[11px] text-[var(--ink-primary)]"
                >
                  Portfolio
                  <ArrowSquareOut size={12} weight="bold" />
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="btn-press inline-flex items-center justify-center gap-1 rounded-[var(--radius-xs)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-2 font-mono text-[11px] font-medium text-[var(--status-danger)]"
                >
                  <SignOut size={13} weight="bold" />
                  Sign Out
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Per-IP Forensic Drill-Down Drawer */}
      <IpForensicDrawer
        ip={selectedIp}
        onClose={() => setSelectedIp(null)}
        onUpdated={() => {
          fetchSnapshot({ fresh: true });
          showToast("Updated IP classification & access control", "success");
        }}
      />

      {/* Toast Notification (Positioned cleanly above mobile bottom bar) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-3 bottom-[5.25rem] left-3 z-40 rounded-[var(--radius-sm)] border px-4 py-2.5 font-mono text-xs shadow-[var(--shadow-float)] sm:left-auto sm:right-5 sm:max-w-md lg:bottom-5 ${
            toast.tone === "error"
              ? "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
              : toast.tone === "info"
                ? "border-[var(--accent-border)] bg-[var(--bg-surface)] text-[var(--accent-deep)]"
                : "border-[var(--status-positive-border)] bg-[var(--status-positive-bg)] text-[var(--status-positive)]"
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
