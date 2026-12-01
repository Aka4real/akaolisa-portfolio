"use client";

import { useEffect, useState } from "react";
import {
  Archive,
  ArrowsClockwise,
  ArrowUpRight,
  CalendarBlank,
  CalendarCheck,
  ChatCircleDots,
  CheckCircle,
  Clock,
  EnvelopeSimple,
  LinkSimple,
  LockKey,
  PaperPlaneTilt,
  Plus,
  Prohibit,
  SlidersHorizontal,
  Trash,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react";
import {
  DAY_NAMES,
  formatTimeForTimeZone,
  formatUtcPlus1Full,
} from "@/lib/scheduling/availability";
import type {
  AdminScheduleRelaySnapshot,
  InterviewBooking,
  PrivateRelayMessage,
  WeeklyDayRule,
} from "@/lib/scheduling/types";
import {
  countryFlag,
  formatDateTime,
  formatRelativeTime,
} from "../adminFormat";

type SubTabId = "relay" | "bookings" | "schedule" | "calendly";

export interface AdminScheduleActionResponse {
  ok?: boolean;
  error?: string;
  snapshot?: AdminScheduleRelaySnapshot;
  emailResult?: {
    emailSent: boolean;
    mailtoUrl: string;
    subject: string;
    plainBody: string;
  } | null;
}

interface ScheduleAndRelayViewProps {
  data: AdminScheduleRelaySnapshot | null;
  loading: boolean;
  onSelectIp: (ip: string) => void;
  onScheduleAction: (
    payload: Record<string, unknown>,
    successMsg: string
  ) => Promise<AdminScheduleActionResponse | null>;
}

const BOOKING_STATUS_BADGE: Record<
  InterviewBooking["status"],
  { label: string; className: string }
> = {
  pending: {
    label: "Pending Hold",
    className:
      "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]",
  },
  confirmed: {
    label: "Confirmed",
    className:
      "border-[var(--status-positive-border)] bg-[var(--status-positive-bg)] text-[var(--status-positive)]",
  },
  declined: {
    label: "Declined",
    className:
      "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]",
  },
  cancelled: {
    label: "Cancelled",
    className:
      "border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--ink-muted)]",
  },
  completed: {
    label: "Completed",
    className:
      "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-deep)]",
  },
  manual_block: {
    label: "Manual Block",
    className:
      "border-[var(--border-strong)] bg-[var(--bg-recessed)] text-[var(--ink-secondary)]",
  },
};

const RELAY_STATUS_BADGE: Record<
  PrivateRelayMessage["status"],
  { label: string; className: string }
> = {
  unread: {
    label: "Unread",
    className:
      "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-deep)]",
  },
  read: {
    label: "Read",
    className:
      "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]",
  },
  replied: {
    label: "Replied",
    className:
      "border-[var(--status-positive-border)] bg-[var(--status-positive-bg)] text-[var(--status-positive)]",
  },
  archived: {
    label: "Archived",
    className:
      "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-muted)]",
  },
};

export function ScheduleAndRelayView({
  data,
  loading,
  onSelectIp,
  onScheduleAction,
}: ScheduleAndRelayViewProps) {
  const [subTab, setSubTab] = useState<SubTabId>("relay");
  const [relayFilter, setRelayFilter] = useState<
    "all" | "unread" | "interviews" | "requests" | "archived"
  >("all");
  const [bookingFilter, setBookingFilter] = useState<
    "pending" | "confirmed" | "declined" | "manual_block" | "all"
  >("all");

  // Relay reply & note UI states
  const [expandedSnippetIds, setExpandedSnippetIds] = useState<
    Record<string, boolean>
  >({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [mailtoBanner, setMailtoBanner] = useState<{
    label: string;
    mailtoUrl: string;
  } | null>(null);

  // Booking decision controls
  const [bookingLinkDrafts, setBookingLinkDrafts] = useState<
    Record<string, string>
  >({});
  const [bookingMessageDrafts, setBookingMessageDrafts] = useState<
    Record<string, string>
  >({});
  const [sendEmailOnAction, setSendEmailOnAction] = useState(true);

  // Manual block form
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualStatus, setManualStatus] = useState<"manual_block" | "confirmed">(
    "manual_block"
  );
  const [manualDate, setManualDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [manualStartTime, setManualStartTime] = useState("13:00");
  const [manualDuration, setManualDuration] = useState(60);
  const [manualTitle, setManualTitle] = useState("Clinical / Off-site Block");
  const [manualName, setManualName] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [manualNotes, setManualNotes] = useState("");

  // Schedule editor form state
  const [acceptingBookings, setAcceptingBookings] = useState(true);
  const [defaultDuration, setDefaultDuration] = useState(30);
  const [bufferMinutes, setBufferMinutes] = useState(15);
  const [minNoticeHours, setMinNoticeHours] = useState(4);
  const [horizonDays, setHorizonDays] = useState(14);
  const [defaultMeetingLocation, setDefaultMeetingLocation] = useState("");
  const [weeklyRules, setWeeklyRules] = useState<WeeklyDayRule[]>([]);

  // Date override form state
  const [overrideDate, setOverrideDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [overrideUnavailable, setOverrideUnavailable] = useState(true);
  const [overrideStart, setOverrideStart] = useState("10:00");
  const [overrideEnd, setOverrideEnd] = useState("15:00");
  const [overrideNote, setOverrideNote] = useState("");

  // Calendly override form state
  const [calendlyUrlDraft, setCalendlyUrlDraft] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  // Hydrate editable settings whenever schedule snapshot updates
  useEffect(() => {
    if (!data) return;
    setAcceptingBookings(data.schedule.acceptingBookings);
    setDefaultDuration(data.schedule.defaultDurationMinutes);
    setBufferMinutes(data.schedule.bufferMinutes);
    setMinNoticeHours(data.schedule.minNoticeHours);
    setHorizonDays(data.schedule.horizonDays);
    setDefaultMeetingLocation(data.schedule.defaultMeetingLocation ?? "");
    setWeeklyRules(data.schedule.weeklyRules);
    setCalendlyUrlDraft(data.schedule.calendlyUrlOverride ?? "");
  }, [data]);

  if (loading && !data) {
    return (
      <div className="py-16 text-center font-mono text-xs text-[var(--ink-muted)]">
        Loading Private Relay Channel &amp; Schedule Book...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-6 text-xs text-[var(--status-danger)]">
        Unable to load Schedule &amp; Private Relay data. Click Sync in the top
        bar to retry.
      </div>
    );
  }

  const visibleRelays = data.relayMessages.filter((r) => {
    if (relayFilter === "unread") return r.status === "unread";
    if (relayFilter === "interviews") return r.category === "interview_request";
    if (relayFilter === "requests") return r.category !== "interview_request";
    if (relayFilter === "archived") return r.status === "archived";
    return r.status !== "archived";
  });

  const visibleBookings = data.bookings.filter((b) => {
    if (bookingFilter === "all") return true;
    if (bookingFilter === "declined") {
      return b.status === "declined" || b.status === "cancelled";
    }
    return b.status === bookingFilter;
  });

  const sortedOverrides = Object.values(data.schedule.dateOverrides).sort(
    (a, b) => a.date.localeCompare(b.date)
  );

  async function handleBookingTransition(
    booking: InterviewBooking,
    status: InterviewBooking["status"]
  ) {
    setBusyAction(true);
    setMailtoBanner(null);
    try {
      const meetingLink =
        bookingLinkDrafts[booking.id] ??
        booking.meetingLink ??
        data?.schedule.defaultMeetingLocation ??
        "";
      const adminMessage = bookingMessageDrafts[booking.id] ?? "";

      const res = await onScheduleAction(
        {
          action: "update_booking_status",
          bookingId: booking.id,
          status,
          meetingLink,
          adminMessage,
          sendEmail:
            sendEmailOnAction &&
            (status === "confirmed" || status === "declined"),
        },
        status === "confirmed"
          ? `Confirmed interview ${booking.referenceCode}`
          : status === "declined"
            ? `Declined ${booking.referenceCode} & released slot`
            : `Updated ${booking.referenceCode} to ${status}`
      );

      if (res?.emailResult && !res.emailResult.emailSent && res.emailResult.mailtoUrl) {
        setMailtoBanner({
          label: `Resend SMTP is not active — click to email ${booking.name} (${booking.email}) directly`,
          mailtoUrl: res.emailResult.mailtoUrl,
        });
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleRelayReply(relay: PrivateRelayMessage) {
    const body = (replyDrafts[relay.id] ?? "").trim();
    if (body.length < 2) return;
    setBusyAction(true);
    setMailtoBanner(null);
    try {
      const res = await onScheduleAction(
        {
          action: "reply_to_relay",
          relayId: relay.id,
          replyBody: body,
        },
        `Reply logged for ${relay.referenceCode}`
      );
      if (res?.ok) {
        setReplyDrafts((prev) => ({ ...prev, [relay.id]: "" }));
        if (
          res.emailResult &&
          !res.emailResult.emailSent &&
          res.emailResult.mailtoUrl
        ) {
          setMailtoBanner({
            label: `Reply saved in Admin thread. Open your email client to deliver to ${relay.email}:`,
            mailtoUrl: res.emailResult.mailtoUrl,
          });
        }
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleSaveScheduleConfig(e: React.FormEvent) {
    e.preventDefault();
    setBusyAction(true);
    try {
      await onScheduleAction(
        {
          action: "update_schedule_config",
          acceptingBookings,
          defaultDurationMinutes: defaultDuration,
          bufferMinutes,
          minNoticeHours,
          horizonDays,
          defaultMeetingLocation,
          weeklyRules,
        },
        "Saved Schedule Book availability rules"
      );
    } finally {
      setBusyAction(false);
    }
  }

  async function handleAddOverride(e: React.FormEvent) {
    e.preventDefault();
    setBusyAction(true);
    try {
      await onScheduleAction(
        {
          action: "upsert_date_override",
          date: overrideDate,
          unavailable: overrideUnavailable,
          start: overrideUnavailable ? undefined : overrideStart,
          end: overrideUnavailable ? undefined : overrideEnd,
          note: overrideNote,
        },
        overrideUnavailable
          ? `Blocked ${overrideDate} in Schedule Book`
          : `Saved custom hours for ${overrideDate}`
      );
      setOverrideNote("");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleAddManualBlock(e: React.FormEvent) {
    e.preventDefault();
    setBusyAction(true);
    try {
      const res = await onScheduleAction(
        {
          action: "add_manual_block",
          status: manualStatus,
          date: manualDate,
          startTimeLagos: manualStartTime,
          durationMinutes: manualDuration,
          title: manualTitle,
          name: manualName,
          email: manualEmail,
          notes: manualNotes,
        },
        manualStatus === "manual_block"
          ? `Blocked ${manualDate} at ${manualStartTime} UTC+1`
          : `Added confirmed meeting on ${manualDate}`
      );
      if (res?.ok) {
        setShowManualForm(false);
        setManualName("");
        setManualEmail("");
        setManualNotes("");
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleSaveCalendlyUrl(e: React.FormEvent) {
    e.preventDefault();
    setBusyAction(true);
    try {
      await onScheduleAction(
        {
          action: "update_schedule_config",
          calendlyUrlOverride: calendlyUrlDraft.trim(),
        },
        calendlyUrlDraft.trim()
          ? "Updated live Calendly URL override"
          : "Cleared Admin Calendly URL override"
      );
    } finally {
      setBusyAction(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Top KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setSubTab("relay")}
          className="surface-elevated btn-press rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-4 text-left hover:border-[var(--accent-border)]"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Private AI Relays
            </span>
            <LockKey size={15} weight="bold" className="text-[var(--accent)]" />
          </div>
          <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-[var(--ink-primary)]">
            {data.counts.unreadRelays}{" "}
            <span className="font-mono text-xs font-normal text-[var(--ink-muted)]">
              unread / {data.relayMessages.length} total
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setSubTab("bookings");
            setBookingFilter("pending");
          }}
          className="surface-elevated btn-press rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-4 text-left hover:border-[var(--status-warning-border)]"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Pending Interview Holds
            </span>
            <Clock
              size={15}
              weight="bold"
              className={
                data.counts.pendingBookings > 0
                  ? "text-[var(--status-warning)]"
                  : "text-[var(--ink-muted)]"
              }
            />
          </div>
          <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-[var(--ink-primary)]">
            {data.counts.pendingBookings}{" "}
            <span className="font-mono text-xs font-normal text-[var(--ink-muted)]">
              awaiting confirmation
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setSubTab("bookings");
            setBookingFilter("confirmed");
          }}
          className="surface-elevated btn-press rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-4 text-left hover:border-[var(--status-positive-border)]"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Confirmed Upcoming
            </span>
            <CalendarCheck
              size={15}
              weight="bold"
              className="text-[var(--status-positive)]"
            />
          </div>
          <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-[var(--ink-primary)]">
            {data.counts.confirmedUpcoming}{" "}
            <span className="font-mono text-xs font-normal text-[var(--ink-muted)]">
              locked in schedule
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("calendly")}
          className="surface-elevated btn-press rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-4 text-left hover:border-[var(--accent-border)]"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Schedule &amp; Calendly
            </span>
            <LinkSimple
              size={15}
              weight="bold"
              className="text-[var(--accent)]"
            />
          </div>
          <p className="mt-1.5 font-mono text-xs font-semibold text-[var(--ink-primary)]">
            {data.schedule.acceptingBookings
              ? "OPEN · Accepting Holds"
              : "PAUSED · Relay Only"}
          </p>
          <p className="mt-0.5 truncate font-mono text-[10.5px] text-[var(--ink-muted)]">
            {data.calendly.effectiveUrl
              ? `Calendly active (${data.calendly.urlSource})`
              : "Built-in Schedule Book active"}
          </p>
        </button>
      </div>

      {/* Graceful mailto banner when Resend isn't configured */}
      {mailtoBanner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 text-xs text-[var(--accent-deep)]">
          <div className="flex items-center gap-2">
            <EnvelopeSimple size={15} weight="bold" />
            <span>{mailtoBanner.label}</span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={mailtoBanner.mailtoUrl}
              className="btn-press inline-flex items-center gap-1 rounded-[var(--radius-xs)] bg-[var(--bg-inverse)] px-3 py-1.5 font-mono text-[11px] font-medium text-[var(--ink-inverse)]"
            >
              Open Prefilled Email
              <ArrowUpRight size={12} weight="bold" />
            </a>
            <button
              type="button"
              onClick={() => setMailtoBanner(null)}
              className="font-mono text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              {
                id: "relay",
                label: "Private AI Relay Channel",
                icon: LockKey,
                badge: data.counts.unreadRelays || undefined,
              },
              {
                id: "bookings",
                label: "Interview Bookings Ledger",
                icon: CalendarCheck,
                badge: data.counts.pendingBookings || undefined,
              },
              {
                id: "schedule",
                label: "Schedule Book & Hours",
                icon: SlidersHorizontal,
              },
              {
                id: "calendly",
                label: "Calendly & Sync Settings",
                icon: LinkSimple,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`btn-press inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] px-3 py-2 font-mono text-[11.5px] font-medium transition-colors ${
                  active
                    ? "bg-[var(--bg-inverse)] text-[var(--ink-inverse)]"
                    : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <Icon size={14} weight={active ? "fill" : "bold"} />
                <span>{tab.label}</span>
                {"badge" in tab && tab.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-[var(--accent-soft)] text-[var(--accent-deep)]"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <span className="font-mono text-[10.5px] text-[var(--ink-muted)]">
          Isolated store: {data.storage.driver} (protected from telemetry wipes)
        </span>
      </div>

      {/* ================================================================== */}
      {/* SUB-TAB 1: PRIVATE AI RELAY CHANNEL                                */}
      {/* ================================================================== */}
      {subTab === "relay" && (
        <section className="surface-elevated rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                Private AI-to-Admin Relay Channel ({data.relayMessages.length})
              </h2>
              <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                Direct visitor requests &amp; interview holds captured by your
                AI Concierge with full conversation context
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "Inbox" },
                  { id: "unread", label: `Unread (${data.counts.unreadRelays})` },
                  { id: "interviews", label: "Interviews" },
                  { id: "requests", label: "Requests" },
                  { id: "archived", label: "Archived" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRelayFilter(f.id)}
                  className={`rounded-[var(--radius-xs)] px-2.5 py-1 font-mono text-[11px] ${
                    relayFilter === f.id
                      ? "bg-[var(--bg-inverse)] text-[var(--ink-inverse)]"
                      : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-3.5">
            {visibleRelays.length === 0 ? (
              <p className="py-10 text-center font-mono text-xs text-[var(--ink-muted)]">
                No relayed messages in this view yet. When visitors ask your AI
                Assistant to arrange an interview or pass along a message, it
                lands privately right here.
              </p>
            ) : (
              visibleRelays.map((relay) => {
                const statusBadge = RELAY_STATUS_BADGE[relay.status];
                const linkedBooking = relay.linkedBookingId
                  ? data.bookings.find((b) => b.id === relay.linkedBookingId)
                  : undefined;
                const snippetOpen = Boolean(expandedSnippetIds[relay.id]);
                const noteValue =
                  noteDrafts[relay.id] !== undefined
                    ? noteDrafts[relay.id]
                    : relay.adminNote;

                return (
                  <div
                    key={relay.id}
                    className={`rounded-[var(--radius-sm)] border p-4 text-xs ${
                      relay.status === "unread"
                        ? "border-[var(--accent-border)] bg-[var(--bg-surface)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/35"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--ink-primary)]">
                            {relay.name}
                          </span>
                          <a
                            href={`mailto:${relay.email}`}
                            className="font-mono text-[11px] text-[var(--accent-deep)] hover:underline"
                          >
                            {relay.email}
                          </a>
                          {relay.company && (
                            <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[10px] text-[var(--ink-secondary)]">
                              {relay.company}
                            </span>
                          )}
                          <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--ink-primary)]">
                            {relay.referenceCode}
                          </span>
                          <span
                            className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${statusBadge.className}`}
                          >
                            {statusBadge.label}
                          </span>
                          <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ink-secondary)]">
                            {relay.category.replace(/_/g, " ")}
                          </span>
                        </div>

                        <p className="font-mono text-[10.5px] text-[var(--ink-muted)]">
                          {formatDateTime(relay.timestamp)} (
                          {formatRelativeTime(relay.timestamp)}) ·{" "}
                          <button
                            type="button"
                            onClick={() => onSelectIp(relay.ip)}
                            className="text-[var(--accent-deep)] hover:underline"
                          >
                            {relay.ip}
                          </button>{" "}
                          ({countryFlag(relay.geo.country)} {relay.geo.city},{" "}
                          {relay.geo.country})
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {relay.status === "unread" ? (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() =>
                              onScheduleAction(
                                {
                                  action: "update_relay_status",
                                  relayId: relay.id,
                                  status: "read",
                                },
                                `Marked ${relay.referenceCode} as read`
                              )
                            }
                            className="btn-press inline-flex items-center gap-1 rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-[10.5px] text-[var(--ink-primary)] hover:border-[var(--accent)]"
                          >
                            <CheckCircle size={12} weight="bold" />
                            Mark Read
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() =>
                              onScheduleAction(
                                {
                                  action: "update_relay_status",
                                  relayId: relay.id,
                                  status: "unread",
                                },
                                `Marked ${relay.referenceCode} as unread`
                              )
                            }
                            className="btn-press inline-flex items-center gap-1 rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-[10.5px] text-[var(--ink-secondary)]"
                          >
                            Mark Unread
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() =>
                            onScheduleAction(
                              {
                                action: "update_relay_status",
                                relayId: relay.id,
                                status:
                                  relay.status === "archived"
                                    ? "read"
                                    : "archived",
                              },
                              relay.status === "archived"
                                ? `Restored ${relay.referenceCode} to inbox`
                                : `Archived ${relay.referenceCode}`
                            )
                          }
                          className="btn-press inline-flex items-center gap-1 rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-[10.5px] text-[var(--ink-secondary)]"
                        >
                          <Archive size={12} weight="bold" />
                          {relay.status === "archived" ? "Unarchive" : "Archive"}
                        </button>
                        <button
                          type="button"
                          disabled={busyAction}
                          title="Delete relay entry"
                          onClick={() =>
                            onScheduleAction(
                              { action: "delete_relay", relayId: relay.id },
                              `Deleted ${relay.referenceCode}`
                            )
                          }
                          className="btn-press inline-flex items-center justify-center rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--ink-muted)] hover:border-[var(--status-danger-border)] hover:text-[var(--status-danger)]"
                        >
                          <Trash size={12} weight="bold" />
                        </button>
                      </div>
                    </div>

                    <p className="mt-2.5 text-xs font-semibold text-[var(--ink-primary)]">
                      {relay.subject}
                    </p>
                    <p className="mt-1.5 whitespace-pre-wrap rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-3 text-[12.5px] leading-relaxed text-[var(--ink-primary)]">
                      {relay.message}
                    </p>

                    {/* Linked Interview Booking Shortcut */}
                    {linkedBooking && (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-xs)] border border-[var(--accent-border)] bg-[var(--accent-soft)]/50 px-3 py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <CalendarCheck
                            size={14}
                            weight="bold"
                            className="text-[var(--accent-deep)]"
                          />
                          <span className="font-mono text-[11px] font-semibold text-[var(--ink-primary)]">
                            {formatUtcPlus1Full(
                              Date.parse(linkedBooking.startIso)
                            )}{" "}
                            ({linkedBooking.durationMinutes}m)
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${BOOKING_STATUS_BADGE[linkedBooking.status].className}`}
                          >
                            {BOOKING_STATUS_BADGE[linkedBooking.status].label}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {linkedBooking.status === "pending" && (
                            <>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() =>
                                  handleBookingTransition(
                                    linkedBooking,
                                    "confirmed"
                                  )
                                }
                                className="btn-press rounded-[var(--radius-xs)] bg-[var(--status-positive)] px-2.5 py-1 font-mono text-[10.5px] font-semibold text-white"
                              >
                                Confirm Hold
                              </button>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() =>
                                  handleBookingTransition(
                                    linkedBooking,
                                    "declined"
                                  )
                                }
                                className="btn-press rounded-[var(--radius-xs)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-1 font-mono text-[10.5px] font-semibold text-[var(--status-danger)]"
                              >
                                Decline
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setSubTab("bookings")}
                            className="font-mono text-[10.5px] font-medium text-[var(--accent-deep)] hover:underline"
                          >
                            View in Ledger
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Expandable AI Conversation Transcript Snippet */}
                    {relay.conversationSnippet.length > 0 && (
                      <div className="mt-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSnippetIds((prev) => ({
                              ...prev,
                              [relay.id]: !prev[relay.id],
                            }))
                          }
                          className="inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-[var(--accent-deep)] hover:underline"
                        >
                          <ChatCircleDots size={13} weight="bold" />
                          <span>
                            {snippetOpen
                              ? "Hide AI Conversation Context"
                              : `Inspect AI Conversation Context (${relay.conversationSnippet.length} turns)`}
                          </span>
                        </button>
                        {snippetOpen && (
                          <div className="mt-2 space-y-1.5 rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
                            {relay.conversationSnippet.map((turn, idx) => (
                              <div key={idx} className="text-[11.5px]">
                                <span className="font-mono text-[10px] font-semibold uppercase text-[var(--ink-muted)]">
                                  {turn.role === "user" ? relay.name : "AI"}:
                                </span>{" "}
                                <span className="text-[var(--ink-secondary)]">
                                  {turn.content}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Logged Replies */}
                    {relay.replies.length > 0 && (
                      <div className="mt-2.5 space-y-1.5 border-t border-[var(--border-hairline)] pt-2.5">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                          Sent Replies ({relay.replies.length})
                        </p>
                        {relay.replies.map((rep) => (
                          <div
                            key={rep.id}
                            className="rounded-[var(--radius-xs)] border border-[var(--status-positive-border)] bg-[var(--status-positive-bg)]/50 px-3 py-2 text-[11.5px]"
                          >
                            <div className="flex items-center justify-between font-mono text-[10px] text-[var(--ink-muted)]">
                              <span>
                                {rep.sentBy} ·{" "}
                                {rep.delivery === "resend"
                                  ? "Delivered via Resend"
                                  : "Logged (mailto fallback)"}
                              </span>
                              <span>{formatDateTime(rep.timestamp)}</span>
                            </div>
                            <p className="mt-1 whitespace-pre-wrap text-[var(--ink-primary)]">
                              {rep.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Inline Private Note & Quick Reply Row */}
                    <div className="mt-3 grid gap-2.5 border-t border-[var(--border-hairline)] pt-3 lg:grid-cols-2">
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={noteValue}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({
                              ...prev,
                              [relay.id]: e.target.value,
                            }))
                          }
                          placeholder="Private admin note (only visible to you)..."
                          className="flex-1 rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
                        />
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() =>
                            onScheduleAction(
                              {
                                action: "update_relay_status",
                                relayId: relay.id,
                                adminNote: noteValue,
                              },
                              `Saved note on ${relay.referenceCode}`
                            )
                          }
                          className="btn-press rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-[10.5px] font-medium text-[var(--ink-primary)] hover:border-[var(--accent)]"
                        >
                          Save Note
                        </button>
                      </div>

                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={replyDrafts[relay.id] ?? ""}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({
                              ...prev,
                              [relay.id]: e.target.value,
                            }))
                          }
                          placeholder={`Reply to ${relay.name} (${data.resendConfigured ? "sends via Resend" : "prepares mailto"})...`}
                          className="flex-1 rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
                        />
                        <button
                          type="button"
                          disabled={
                            busyAction ||
                            (replyDrafts[relay.id] ?? "").trim().length < 2
                          }
                          onClick={() => handleRelayReply(relay)}
                          className="btn-press inline-flex items-center gap-1 rounded-[var(--radius-xs)] bg-[var(--bg-inverse)] px-3 py-1.5 font-mono text-[10.5px] font-medium text-[var(--ink-inverse)] hover:bg-[var(--accent)] disabled:opacity-45"
                        >
                          <PaperPlaneTilt size={12} weight="bold" />
                          Reply
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* ================================================================== */}
      {/* SUB-TAB 2: INTERVIEW BOOKINGS LEDGER                               */}
      {/* ================================================================== */}
      {subTab === "bookings" && (
        <section className="surface-elevated rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                Interview Bookings &amp; Busy Blocks ({data.bookings.length})
              </h2>
              <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                Pending holds &amp; confirmed slots automatically block the AI
                Schedule Book · Declining immediately releases the slot
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--ink-secondary)]">
                <input
                  type="checkbox"
                  checked={sendEmailOnAction}
                  onChange={(e) => setSendEmailOnAction(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                Email visitor on Confirm/Decline
              </label>
              <button
                type="button"
                onClick={() => setShowManualForm((prev) => !prev)}
                className="btn-press inline-flex items-center gap-1 rounded-[var(--radius-xs)] bg-[var(--bg-inverse)] px-3 py-1.5 font-mono text-[11px] font-medium text-[var(--ink-inverse)] hover:bg-[var(--accent)]"
              >
                <Plus size={12} weight="bold" />
                Add Manual Block / Meeting
              </button>
            </div>
          </div>

          {/* Collapsible Manual Block / External Meeting Form */}
          {showManualForm && (
            <form
              onSubmit={handleAddManualBlock}
              className="mt-4 space-y-3 rounded-[var(--radius-sm)] border border-[var(--accent-border)] bg-[var(--accent-soft)]/40 p-4 text-xs"
            >
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-deep)]">
                Add Manual Commitment or Busy Block (Africa/Lagos UTC+1)
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <select
                  value={manualStatus}
                  onChange={(e) =>
                    setManualStatus(
                      e.target.value as "manual_block" | "confirmed"
                    )
                  }
                  className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
                >
                  <option value="manual_block">Busy / Unavailable Block</option>
                  <option value="confirmed">Confirmed External Meeting</option>
                </select>
                <input
                  type="date"
                  required
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 font-mono text-xs"
                />
                <input
                  type="time"
                  required
                  value={manualStartTime}
                  onChange={(e) => setManualStartTime(e.target.value)}
                  className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 font-mono text-xs"
                />
                <select
                  value={manualDuration}
                  onChange={(e) => setManualDuration(Number(e.target.value))}
                  className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 font-mono text-xs"
                >
                  <option value={30}>30 minutes</option>
                  <option value={45}>45 minutes</option>
                  <option value={60}>1 hour</option>
                  <option value={120}>2 hours</option>
                  <option value={240}>4 hours</option>
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="Title (e.g. FMC Lab Shift or Client Sync)"
                  className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
                />
                <input
                  type="text"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Guest name (optional)"
                  className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
                />
                <input
                  type="email"
                  value={manualEmail}
                  onChange={(e) => setManualEmail(e.target.value)}
                  placeholder="Guest email (optional)"
                  className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder="Notes (optional)"
                  className="min-w-[240px] flex-1 rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowManualForm(false)}
                    className="font-mono text-[11px] text-[var(--ink-secondary)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyAction}
                    className="btn-press rounded-[var(--radius-xs)] bg-[var(--bg-inverse)] px-3.5 py-2 font-mono text-[11px] font-medium text-[var(--ink-inverse)]"
                  >
                    Save Entry
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Filter pills */}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: `All (${data.bookings.length})` },
                {
                  id: "pending",
                  label: `Pending (${data.counts.pendingBookings})`,
                },
                {
                  id: "confirmed",
                  label: `Confirmed (${data.bookings.filter((b) => b.status === "confirmed").length})`,
                },
                {
                  id: "manual_block",
                  label: `Manual Blocks (${data.bookings.filter((b) => b.status === "manual_block").length})`,
                },
                { id: "declined", label: "Declined / Cancelled" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setBookingFilter(f.id)}
                className={`rounded-[var(--radius-xs)] px-2.5 py-1 font-mono text-[11px] ${
                  bookingFilter === f.id
                    ? "bg-[var(--bg-inverse)] text-[var(--ink-inverse)]"
                    : "border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-3">
            {visibleBookings.length === 0 ? (
              <p className="py-10 text-center font-mono text-xs text-[var(--ink-muted)]">
                No interview holds or blocks in this filter yet.
              </p>
            ) : (
              visibleBookings.map((booking) => {
                const badge = BOOKING_STATUS_BADGE[booking.status];
                const startMs = Date.parse(booking.startIso);
                const utcLabel = formatUtcPlus1Full(startMs);
                const visitorLabel = booking.visitorTimezone
                  ? formatTimeForTimeZone(startMs, booking.visitorTimezone)
                      .fullLabel
                  : null;
                const linkVal =
                  bookingLinkDrafts[booking.id] ??
                  booking.meetingLink ??
                  data.schedule.defaultMeetingLocation ??
                  "";
                const msgVal = bookingMessageDrafts[booking.id] ?? "";

                return (
                  <div
                    key={booking.id}
                    className={`rounded-[var(--radius-sm)] border p-4 text-xs ${
                      booking.status === "pending"
                        ? "border-[var(--status-warning-border)] bg-[var(--bg-surface)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/35"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
                            {utcLabel}
                          </span>
                          <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ink-secondary)]">
                            {booking.durationMinutes} min ·{" "}
                            {booking.interviewType}
                          </span>
                          <span
                            className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                            {booking.referenceCode}
                          </span>
                        </div>

                        <p className="text-xs text-[var(--ink-primary)]">
                          <span className="font-semibold">{booking.name}</span>
                          {booking.email && (
                            <>
                              {" "}
                              ·{" "}
                              <a
                                href={`mailto:${booking.email}`}
                                className="font-mono text-[11px] text-[var(--accent-deep)] hover:underline"
                              >
                                {booking.email}
                              </a>
                            </>
                          )}
                          {booking.company && (
                            <span className="text-[var(--ink-secondary)]">
                              {" "}
                              · {booking.company}
                            </span>
                          )}
                        </p>

                        <p className="font-mono text-[10.5px] text-[var(--ink-muted)]">
                          Source: {booking.source}
                          {visitorLabel && visitorLabel !== utcLabel
                            ? ` · Visitor Local: ${visitorLabel}`
                            : ""}{" "}
                          ·{" "}
                          <button
                            type="button"
                            onClick={() => onSelectIp(booking.ip)}
                            className="text-[var(--accent-deep)] hover:underline"
                          >
                            {booking.ip}
                          </button>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {booking.status === "pending" && (
                          <>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() =>
                                handleBookingTransition(booking, "confirmed")
                              }
                              className="btn-press inline-flex items-center gap-1 rounded-[var(--radius-xs)] bg-[var(--status-positive)] px-3 py-1.5 font-mono text-[11px] font-semibold text-white"
                            >
                              <CheckCircle size={13} weight="bold" />
                              Confirm
                            </button>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() =>
                                handleBookingTransition(booking, "declined")
                              }
                              className="btn-press inline-flex items-center gap-1 rounded-[var(--radius-xs)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-1.5 font-mono text-[11px] font-semibold text-[var(--status-danger)]"
                            >
                              <XCircle size={13} weight="bold" />
                              Decline &amp; Release
                            </button>
                          </>
                        )}
                        {booking.status === "confirmed" && (
                          <>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() =>
                                handleBookingTransition(booking, "completed")
                              }
                              className="btn-press rounded-[var(--radius-xs)] border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-1 font-mono text-[10.5px] font-medium text-[var(--accent-deep)]"
                            >
                              Mark Completed
                            </button>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() =>
                                handleBookingTransition(booking, "cancelled")
                              }
                              className="btn-press rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-[10.5px] text-[var(--ink-secondary)]"
                            >
                              Cancel Slot
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={busyAction}
                          title="Delete booking record"
                          onClick={() =>
                            onScheduleAction(
                              {
                                action: "delete_booking",
                                bookingId: booking.id,
                              },
                              `Removed booking ${booking.referenceCode}`
                            )
                          }
                          className="btn-press rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--ink-muted)] hover:border-[var(--status-danger-border)] hover:text-[var(--status-danger)]"
                        >
                          <Trash size={12} weight="bold" />
                        </button>
                      </div>
                    </div>

                    {booking.notes && (
                      <p className="mt-2 whitespace-pre-wrap rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-2.5 text-xs text-[var(--ink-secondary)]">
                        {booking.notes}
                      </p>
                    )}

                    {booking.status === "pending" && (
                      <div className="mt-3 grid gap-2 border-t border-[var(--border-hairline)] pt-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={linkVal}
                          onChange={(e) =>
                            setBookingLinkDrafts((prev) => ({
                              ...prev,
                              [booking.id]: e.target.value,
                            }))
                          }
                          placeholder="Meeting link (Google Meet / Zoom / location)..."
                          className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
                        />
                        <input
                          type="text"
                          value={msgVal}
                          onChange={(e) =>
                            setBookingMessageDrafts((prev) => ({
                              ...prev,
                              [booking.id]: e.target.value,
                            }))
                          }
                          placeholder="Optional note included in confirmation/decline email..."
                          className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
                        />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* ================================================================== */}
      {/* SUB-TAB 3: SCHEDULE BOOK & AVAILABILITY EDITOR                     */}
      {/* ================================================================== */}
      {subTab === "schedule" && (
        <div className="grid gap-5 xl:grid-cols-12">
          {/* Weekly Recurring Schedule Editor */}
          <form
            onSubmit={handleSaveScheduleConfig}
            className="surface-elevated space-y-5 rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-5 xl:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
              <div>
                <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                  Weekly Schedule Book (Africa/Lagos · UTC+1)
                </h2>
                <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                  The AI Assistant &amp; /contact slot picker read these exact
                  hours live
                </p>
              </div>

              <button
                type="button"
                onClick={() => setAcceptingBookings((prev) => !prev)}
                className={`btn-press inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold ${
                  acceptingBookings
                    ? "border-[var(--status-positive-border)] bg-[var(--status-positive-bg)] text-[var(--status-positive)]"
                    : "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    acceptingBookings
                      ? "bg-[var(--status-positive)]"
                      : "bg-[var(--status-warning)]"
                  }`}
                />
                {acceptingBookings
                  ? "Accepting Bookings"
                  : "Paused (Relay Only)"}
              </button>
            </div>

            {/* Day-by-Day Hours */}
            <div className="space-y-2">
              {weeklyRules.map((rule) => (
                <div
                  key={rule.dayOfWeek}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                >
                  <label className="inline-flex w-32 items-center gap-2 font-medium text-[var(--ink-primary)]">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setWeeklyRules((prev) =>
                          prev.map((r) =>
                            r.dayOfWeek === rule.dayOfWeek
                              ? { ...r, enabled: checked }
                              : r
                          )
                        );
                      }}
                      className="accent-[var(--accent)]"
                    />
                    <span>{DAY_NAMES[rule.dayOfWeek]}</span>
                  </label>

                  {rule.enabled ? (
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <input
                        type="time"
                        value={rule.start}
                        onChange={(e) => {
                          const val = e.target.value;
                          setWeeklyRules((prev) =>
                            prev.map((r) =>
                              r.dayOfWeek === rule.dayOfWeek
                                ? { ...r, start: val }
                                : r
                            )
                          );
                        }}
                        className="rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-1 text-xs"
                      />
                      <span className="text-[var(--ink-muted)]">to</span>
                      <input
                        type="time"
                        value={rule.end}
                        onChange={(e) => {
                          const val = e.target.value;
                          setWeeklyRules((prev) =>
                            prev.map((r) =>
                              r.dayOfWeek === rule.dayOfWeek
                                ? { ...r, end: val }
                                : r
                            )
                          );
                        }}
                        className="rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-1 text-xs"
                      />
                      <span className="text-[10.5px] text-[var(--ink-muted)]">
                        UTC+1
                      </span>
                    </div>
                  ) : (
                    <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                      Unavailable
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Slot Rules Grid */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex flex-col gap-1">
                <label className="font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">
                  Default Slot (m)
                </label>
                <input
                  type="number"
                  min={15}
                  max={90}
                  step={15}
                  value={defaultDuration}
                  onChange={(e) => setDefaultDuration(Number(e.target.value))}
                  className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">
                  Buffer (m)
                </label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  step={5}
                  value={bufferMinutes}
                  onChange={(e) => setBufferMinutes(Number(e.target.value))}
                  className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">
                  Min Notice (h)
                </label>
                <input
                  type="number"
                  min={0}
                  max={72}
                  value={minNoticeHours}
                  onChange={(e) => setMinNoticeHours(Number(e.target.value))}
                  className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">
                  Horizon (days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={horizonDays}
                  onChange={(e) => setHorizonDays(Number(e.target.value))}
                  className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="font-mono text-[10.5px] uppercase text-[var(--ink-muted)]">
                Default Meeting Link / Location (included on confirmation)
              </label>
              <input
                type="text"
                value={defaultMeetingLocation}
                onChange={(e) => setDefaultMeetingLocation(e.target.value)}
                placeholder="e.g. https://meet.google.com/xxx-xxxx-xxx or Google Meet link sent on confirmation"
                className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink-primary)]"
              />
            </div>

            <div className="flex justify-end border-t border-[var(--border-hairline)] pt-4">
              <button
                type="submit"
                disabled={busyAction}
                className="btn-press rounded-[var(--radius-sm)] bg-[var(--bg-inverse)] px-4 py-2 font-mono text-xs font-medium text-[var(--ink-inverse)] hover:bg-[var(--accent)] disabled:opacity-50"
              >
                Save Schedule Book
              </button>
            </div>
          </form>

          {/* Right Column: Date Overrides + Live AI Preview */}
          <div className="space-y-5 xl:col-span-5">
            {/* Blocked Dates & Custom Hours */}
            <section className="surface-elevated rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-5">
              <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-3">
                <Prohibit
                  size={16}
                  weight="bold"
                  className="text-[var(--status-danger)]"
                />
                <div>
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                    Blocked Dates &amp; Date Overrides
                  </h3>
                  <p className="font-mono text-[10.5px] text-[var(--ink-muted)]">
                    Block off clinical duty days, travel, or set one-off custom
                    hours
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleAddOverride}
                className="mt-3.5 space-y-2.5 text-xs"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    required
                    value={overrideDate}
                    onChange={(e) => setOverrideDate(e.target.value)}
                    className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-xs"
                  />
                  <select
                    value={overrideUnavailable ? "blocked" : "custom"}
                    onChange={(e) =>
                      setOverrideUnavailable(e.target.value === "blocked")
                    }
                    className="rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
                  >
                    <option value="blocked">Fully Unavailable (Block)</option>
                    <option value="custom">Custom Hours</option>
                  </select>
                </div>

                {!overrideUnavailable && (
                  <div className="flex items-center gap-2 font-mono text-xs">
                    <input
                      type="time"
                      value={overrideStart}
                      onChange={(e) => setOverrideStart(e.target.value)}
                      className="flex-1 rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1.5"
                    />
                    <span className="text-[var(--ink-muted)]">to</span>
                    <input
                      type="time"
                      value={overrideEnd}
                      onChange={(e) => setOverrideEnd(e.target.value)}
                      className="flex-1 rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1.5"
                    />
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={overrideNote}
                    onChange={(e) => setOverrideNote(e.target.value)}
                    placeholder="Reason / note (private, e.g. FMC Lab Duty)"
                    className="flex-1 rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busyAction}
                    className="btn-press rounded-[var(--radius-xs)] bg-[var(--bg-inverse)] px-3 py-1.5 font-mono text-[11px] font-medium text-[var(--ink-inverse)]"
                  >
                    Save
                  </button>
                </div>
              </form>

              {sortedOverrides.length > 0 && (
                <div className="mt-3.5 space-y-1.5 border-t border-[var(--border-hairline)] pt-3">
                  {sortedOverrides.map((ov) => (
                    <div
                      key={ov.date}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-[var(--ink-primary)]">
                          {ov.date}
                        </span>{" "}
                        <span
                          className={`font-mono text-[10.5px] ${
                            ov.unavailable
                              ? "text-[var(--status-danger)]"
                              : "text-[var(--accent-deep)]"
                          }`}
                        >
                          {ov.unavailable
                            ? "BLOCKED"
                            : `${ov.start}–${ov.end} UTC+1`}
                        </span>
                        {ov.note && (
                          <span className="ml-1.5 text-[11px] text-[var(--ink-muted)]">
                            · {ov.note}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() =>
                          onScheduleAction(
                            { action: "remove_date_override", date: ov.date },
                            `Removed override for ${ov.date}`
                          )
                        }
                        className="text-[var(--ink-muted)] hover:text-[var(--status-danger)]"
                      >
                        <Trash size={13} weight="bold" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Live AI Availability Preview */}
            <section className="surface-elevated rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-5">
              <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-3">
                <CalendarBlank
                  size={16}
                  weight="bold"
                  className="text-[var(--accent)]"
                />
                <div>
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                    Live Open Slots Preview (Next 7 Days)
                  </h3>
                  <p className="font-mono text-[10.5px] text-[var(--ink-muted)]">
                    Exact slots the AI Assistant currently reports to visitors
                  </p>
                </div>
              </div>

              <div className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1">
                {data.upcomingPreview.length === 0 ? (
                  <p className="py-4 text-center font-mono text-xs text-[var(--ink-muted)]">
                    No open slots right now (paused or fully blocked).
                  </p>
                ) : (
                  data.upcomingPreview.map((day) => (
                    <div
                      key={day.date}
                      className="rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-semibold text-[var(--ink-primary)]">
                          {day.dayLabel}
                        </span>
                        <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                          {day.slots.length} slots
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {day.slots.slice(0, 8).map((slot) => (
                          <span
                            key={slot.startIso}
                            className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--ink-secondary)]"
                          >
                            {slot.labelUtcPlus1.replace(" UTC+1", "")}
                          </span>
                        ))}
                        {day.slots.length > 8 && (
                          <span className="px-1 font-mono text-[10px] text-[var(--ink-muted)]">
                            +{day.slots.length - 8} more
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* SUB-TAB 4: CALENDLY & EMAIL SYNC SETTINGS                          */}
      {/* ================================================================== */}
      {subTab === "calendly" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleSaveCalendlyUrl}
            className="surface-elevated space-y-4 rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-5 lg:col-span-7"
          >
            <div className="border-b border-[var(--border-hairline)] pb-3">
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                Calendly Scheduling Link (Live Override)
              </h2>
              <p className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                Paste your Calendly URL here to instantly enable the inline
                Calendly widget on /contact and prefilled links in the AI Drawer
                without redeploying
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-calendly-url"
                className="font-mono text-[11px] font-semibold uppercase text-[var(--ink-secondary)]"
              >
                Calendly URL Override
              </label>
              <input
                id="admin-calendly-url"
                type="url"
                value={calendlyUrlDraft}
                onChange={(e) => setCalendlyUrlDraft(e.target.value)}
                placeholder="https://calendly.com/your-handle/30min"
                className="w-full rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs text-[var(--ink-primary)]"
              />
              <p className="font-mono text-[10.5px] text-[var(--ink-muted)]">
                Effective URL:{" "}
                <span className="font-semibold text-[var(--ink-primary)]">
                  {data.calendly.effectiveUrl ?? "None (Using built-in Schedule Book)"}
                </span>{" "}
                · Source: <span className="uppercase">{data.calendly.urlSource}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={busyAction}
                className="btn-press rounded-[var(--radius-sm)] bg-[var(--bg-inverse)] px-4 py-2 font-mono text-xs font-medium text-[var(--ink-inverse)] hover:bg-[var(--accent)]"
              >
                Save Calendly URL
              </button>
              {data.schedule.calendlyUrlOverride && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => {
                    setCalendlyUrlDraft("");
                    onScheduleAction(
                      {
                        action: "update_schedule_config",
                        calendlyUrlOverride: "",
                      },
                      "Cleared Admin Calendly URL override"
                    );
                  }}
                  className="btn-press rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs text-[var(--ink-secondary)]"
                >
                  Clear Override
                </button>
              )}
              {data.calendly.effectiveUrl && (
                <a
                  href={data.calendly.effectiveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto inline-flex items-center gap-1 font-mono text-xs font-medium text-[var(--accent-deep)] hover:underline"
                >
                  Test Link
                  <ArrowUpRight size={13} weight="bold" />
                </a>
              )}
            </div>
          </form>

          <section className="surface-elevated space-y-4 rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-5 lg:col-span-5">
            <div className="border-b border-[var(--border-hairline)] pb-3">
              <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                Calendly API v2 Busy Sync &amp; Email Relay
              </h3>
              <p className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                Optional server-side calendar conflict sync &amp; notifications
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--ink-primary)]">
                    CALENDLY_API_TOKEN
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      data.calendly.apiTokenConfigured
                        ? "border-[var(--status-positive-border)] bg-[var(--status-positive-bg)] text-[var(--status-positive)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-muted)]"
                    }`}
                  >
                    {data.calendly.apiTokenConfigured ? "Configured" : "Optional"}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-[var(--ink-muted)]">
                  Synced busy windows:{" "}
                  <strong className="text-[var(--ink-primary)]">
                    {data.calendly.syncState.busyWindows.length}
                  </strong>{" "}
                  · Last sync:{" "}
                  {data.calendly.syncState.lastSyncedAt
                    ? formatRelativeTime(data.calendly.syncState.lastSyncedAt)
                    : "Never"}
                </p>
                {data.calendly.syncState.lastError && (
                  <p className="mt-1.5 flex items-center gap-1 font-mono text-[10.5px] text-[var(--status-danger)]">
                    <WarningCircle size={13} weight="bold" />
                    <span>{data.calendly.syncState.lastError}</span>
                  </p>
                )}
                {data.calendly.apiTokenConfigured && (
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() =>
                      onScheduleAction(
                        { action: "sync_calendly_now" },
                        "Synced busy windows from Calendly API"
                      )
                    }
                    className="btn-press mt-2.5 inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--accent)]"
                  >
                    <ArrowsClockwise size={13} weight="bold" />
                    Sync Calendly Now
                  </button>
                )}
              </div>

              <div className="rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--ink-primary)]">
                    Resend Alert &amp; Confirmation Emails
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      data.resendConfigured
                        ? "border-[var(--status-positive-border)] bg-[var(--status-positive-bg)] text-[var(--status-positive)]"
                        : "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]"
                    }`}
                  >
                    {data.resendConfigured ? "Active" : "Mailto Fallback"}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                  {data.resendConfigured
                    ? "New AI relays & pending holds alert your inbox automatically, and Confirm/Decline/Reply actions send emails (with .ics invites) directly to visitors."
                    : "RESEND_API_KEY is unset. All relays & holds are safely saved here, and Confirm/Decline/Reply actions prepare 1-click prefilled mailto links."}
                </p>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
