"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  CalendarCheck,
  CheckCircle,
  Clock,
  Globe,
  LockKey,
  WarningCircle,
} from "@phosphor-icons/react";
import type {
  AvailabilitySlot,
  PublicAvailabilityPayload,
} from "@/lib/scheduling/types";
import {
  getClientTelemetryIds,
  trackTelemetryEvent,
} from "@/lib/telemetry/client";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface CalendlyBookingPanelProps {
  availability: PublicAvailabilityPayload | null;
  loading: boolean;
  onRefreshAvailability: (duration?: number) => Promise<void>;
  onSwitchToBrief: () => void;
}

interface BookingSuccessState {
  referenceCode: string;
  name: string;
  email: string;
  interviewType: string;
  slotLabelUtcPlus1: string;
  slotLabelVisitor: string;
  durationMinutes: number;
  prefilledCalendlyUrl?: string | null;
}

export function CalendlyBookingPanel({
  availability,
  loading,
  onRefreshAvailability,
  onSwitchToBrief,
}: CalendlyBookingPanelProps) {
  const hasCalendly = Boolean(availability?.calendlyEmbedUrl);
  const [subMode, setSubMode] = useState<"calendly" | "native" | null>(null);
  const effectiveMode: "calendly" | "native" = hasCalendly
    ? (subMode ?? "calendly")
    : "native";

  const [selectedMeetingTypeId, setSelectedMeetingTypeId] = useState<string>(
    availability?.meetingTypes[0]?.id ?? "technical-interview"
  );
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(
    null
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [notes, setNotes] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booked, setBooked] = useState<BookingSuccessState | null>(null);

  const selectedMeetingType =
    availability?.meetingTypes.find((m) => m.id === selectedMeetingTypeId) ??
    availability?.meetingTypes[0] ?? {
      id: "technical-interview",
      label: "Technical Interview",
      durationMinutes: 30,
      description: "Engineering role evaluation or systems discussion.",
    };

  const days = availability?.days ?? [];
  const activeDay = days[selectedDayIdx] ?? days[0];
  const sameTz =
    availability?.visitorTimezone === availability?.ownerTimezone;

  async function handleMeetingTypeChange(id: string) {
    setSelectedMeetingTypeId(id);
    setSelectedSlot(null);
    setSelectedDayIdx(0);
    const match = availability?.meetingTypes.find((m) => m.id === id);
    if (match) {
      await onRefreshAvailability(match.durationMinutes);
    }
  }

  async function handleBookSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSlot) {
      setError("Please select an open time slot first.");
      return;
    }
    setError(null);

    if (name.trim().length < 2) {
      setError("Please enter your name (at least 2 characters).");
      return;
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError("Please enter a valid work email address.");
      return;
    }

    setSubmitting(true);
    try {
      const { visitorId, sessionId } = getClientTelemetryIds();
      const res = await fetch("/api/schedule/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          company: company.trim() || undefined,
          interviewType: selectedMeetingType.label,
          startIso: selectedSlot.startIso,
          durationMinutes: selectedSlot.durationMinutes,
          notes: notes.trim(),
          source: "contact_page",
          visitorTimezone: availability?.visitorTimezone,
          companyWebsite: honeypot,
          visitorId,
          sessionId,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        booking?: {
          referenceCode: string;
          name: string;
          email: string;
          interviewType: string;
          slotLabelUtcPlus1: string;
          slotLabelVisitor: string;
          durationMinutes: number;
        };
        prefilledCalendlyUrl?: string | null;
      };

      if (!res.ok || !data.ok || !data.booking) {
        setError(data.error || "Unable to hold that slot. Please try another.");
        await onRefreshAvailability(selectedMeetingType.durationMinutes);
        return;
      }

      setBooked({
        ...data.booking,
        prefilledCalendlyUrl: data.prefilledCalendlyUrl,
      });
      setSelectedSlot(null);
      setName("");
      setEmail("");
      setCompany("");
      setNotes("");
      await onRefreshAvailability(selectedMeetingType.durationMinutes);
    } catch {
      setError("Network error submitting booking request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading && !availability) {
    return (
      <div className="mt-6 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-8 text-center font-mono text-xs text-[var(--ink-muted)]">
        Loading live Schedule Book &amp; Calendly availability...
      </div>
    );
  }

  const iframeSrc = (() => {
    if (!availability?.calendlyEmbedUrl) return null;
    try {
      const parsed = new URL(availability.calendlyEmbedUrl);
      if (typeof window !== "undefined" && window.location.hostname) {
        parsed.searchParams.set("embed_domain", window.location.hostname);
      }
      parsed.searchParams.set("embed_type", "Inline");
      return parsed.toString();
    } catch {
      return availability.calendlyEmbedUrl;
    }
  })();

  return (
    <div className="mt-6 space-y-5">
      {/* Sub-mode switcher when Calendly URL is configured */}
      {hasCalendly && (
        <div className="flex flex-col gap-2 rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 p-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="grid w-full grid-cols-2 rounded-[var(--radius-xs)] bg-[var(--bg-surface)] p-0.5 shadow-xs sm:inline-flex sm:w-auto">
            <button
              type="button"
              onClick={() => setSubMode("calendly")}
              className={`rounded-[6px] px-2.5 py-2 font-mono text-[11px] font-medium transition-colors sm:px-3 sm:py-1.5 ${
                effectiveMode === "calendly"
                  ? "bg-[var(--bg-inverse)] text-[var(--ink-inverse)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <span className="sm:hidden">Calendly</span>
              <span className="hidden sm:inline">Calendly Instant Calendar</span>
            </button>
            <button
              type="button"
              onClick={() => setSubMode("native")}
              className={`rounded-[6px] px-2.5 py-2 font-mono text-[11px] font-medium transition-colors sm:px-3 sm:py-1.5 ${
                effectiveMode === "native"
                  ? "bg-[var(--bg-inverse)] text-[var(--ink-inverse)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              <span className="sm:hidden">Direct Hold</span>
              <span className="hidden sm:inline">
                Direct Slot Hold (Schedule Book)
              </span>
            </button>
          </div>

          {availability?.calendlyUrl && (
            <a
              href={availability.calendlyUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackTelemetryEvent({
                  type: "calendly_click",
                  severity: "success",
                  label: "Opened Calendly in new tab from Contact workbench",
                  source: "contact_workbench",
                })
              }
              className="inline-flex items-center justify-center gap-1 px-2 py-1 font-mono text-[11px] font-medium text-[var(--accent-deep)] hover:underline sm:justify-start"
            >
              <span>Open in New Tab</span>
              <ArrowUpRight size={12} weight="bold" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      {/* Mode 1: Inline Calendly Embed */}
      {effectiveMode === "calendly" && iframeSrc ? (
        <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <iframe
            title="Schedule a Call with Akaolisa Enwedo on Calendly"
            src={iframeSrc}
            className="h-[620px] w-full border-0 sm:h-[700px]"
            loading="lazy"
          />
        </div>
      ) : (
        /* Mode 2: Live Built-in Schedule Book Slot Picker */
        <div className="min-w-0 space-y-5">
          {booked && (
            <div
              role="status"
              className="rounded-[var(--radius-md)] border border-[var(--status-positive-border)] bg-[var(--status-positive-bg)] p-4 text-sm text-[var(--ink-primary)]"
            >
              <div className="flex items-start gap-3">
                <CheckCircle
                  size={18}
                  weight="bold"
                  className="mt-0.5 shrink-0 text-[var(--status-positive)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-[var(--ink-primary)]">
                      Interview Slot Held — Pending Confirmation
                    </p>
                    <span className="rounded border border-[var(--status-positive-border)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] font-semibold">
                      {booked.referenceCode}
                    </span>
                  </div>
                  <p className="break-words text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Reserved{" "}
                    <strong className="text-[var(--ink-primary)]">
                      {booked.interviewType} ({booked.durationMinutes}m)
                    </strong>{" "}
                    for{" "}
                    <span className="font-mono font-semibold text-[var(--ink-primary)]">
                      {booked.slotLabelUtcPlus1}
                    </span>
                    {booked.slotLabelVisitor !== booked.slotLabelUtcPlus1
                      ? ` (${booked.slotLabelVisitor})`
                      : ""}
                    . Relayed directly to Akaolisa&apos;s private Admin console
                    for confirmation to {booked.email}.
                  </p>
                  {booked.prefilledCalendlyUrl && (
                    <a
                      href={booked.prefilledCalendlyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackTelemetryEvent({
                          type: "calendly_click",
                          severity: "success",
                          label: "Opened prefilled Calendly after contact hold",
                          source: "contact_receipt",
                        })
                      }
                      className="btn-press mt-2 inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] border border-[var(--accent-border)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-[11px] font-medium text-[var(--accent-deep)] hover:border-[var(--accent)]"
                    >
                      <CalendarCheck size={13} weight="bold" aria-hidden="true" />
                      <span>Also Confirm on Calendly</span>
                      <ArrowUpRight size={11} weight="bold" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          {availability && !availability.acceptingBookings ? (
            <div className="rounded-[var(--radius-md)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-5 text-sm">
              <p className="font-semibold text-[var(--status-warning)]">
                Live calendar holds are currently paused
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                Akaolisa&apos;s instant interview calendar is temporarily
                paused. You can still submit a structured brief or ask the AI
                Assistant to relay your preferred times privately.
              </p>
              <button
                type="button"
                onClick={onSwitchToBrief}
                className="btn-press mt-3 inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-inverse)] px-3.5 py-2 text-xs font-medium text-[var(--ink-inverse)]"
              >
                Switch to Project Brief Form
              </button>
            </div>
          ) : (
            <>
              {/* Meeting Type Selector */}
              {availability && availability.meetingTypes.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-primary)]">
                    1. Select Conversation Type
                  </label>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    {availability.meetingTypes.map((mt) => {
                      const active = mt.id === selectedMeetingType.id;
                      return (
                        <button
                          key={mt.id}
                          type="button"
                          onClick={() => handleMeetingTypeChange(mt.id)}
                          className={`btn-press min-w-0 rounded-[var(--radius-sm)] border p-3 text-left transition-colors ${
                            active
                              ? "border-[var(--accent)] bg-[var(--accent-soft)]/70"
                              : "border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-semibold text-[var(--ink-primary)]">
                              {mt.label}
                            </span>
                            <span className="shrink-0 rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--accent-deep)]">
                              {mt.durationMinutes}m
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--ink-muted)]">
                            {mt.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Day & Time Slot Picker */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[var(--ink-primary)]">
                    2. Choose an Open Day &amp; Time
                  </label>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--ink-muted)]">
                    <Globe size={12} weight="bold" aria-hidden="true" className="shrink-0" />
                    {sameTz
                      ? `${availability?.ownerTimezone ?? "Africa/Lagos"} (${availability?.ownerUtcOffset ?? "UTC+1"})`
                      : `${availability?.visitorTimezone} · Owner ${availability?.ownerUtcOffset ?? "UTC+1"}`}
                  </span>
                </div>

                {days.length === 0 ? (
                  <p className="mt-2.5 rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-4 text-xs text-[var(--ink-muted)]">
                    No open slots within the next{" "}
                    {availability?.horizonDays ?? 14} days. Switch to the
                    Project Brief tab or ask the AI Assistant to relay custom
                    times.
                  </p>
                ) : (
                  <>
                    <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1">
                      {days.map((day, idx) => {
                        const active = idx === selectedDayIdx;
                        return (
                          <button
                            key={day.date}
                            type="button"
                            onClick={() => {
                              setSelectedDayIdx(idx);
                              setSelectedSlot(null);
                              setError(null);
                            }}
                            className={`btn-press shrink-0 rounded-[var(--radius-sm)] border px-3 py-2 text-left transition-colors ${
                              active
                                ? "border-[var(--bg-inverse)] bg-[var(--bg-inverse)] text-[var(--ink-inverse)]"
                                : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                            }`}
                          >
                            <div className="font-mono text-[11px] font-semibold">
                              {day.dayLabel}
                            </div>
                            <div
                              className={`mt-0.5 font-mono text-[10px] ${
                                active
                                  ? "text-white/75"
                                  : "text-[var(--ink-muted)]"
                              }`}
                            >
                              {day.slots.length} open
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {activeDay && (
                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                        {activeDay.slots.map((slot) => {
                          const selected =
                            selectedSlot?.startIso === slot.startIso;
                          return (
                            <button
                              key={slot.startIso}
                              type="button"
                              onClick={() => {
                                setSelectedSlot(slot);
                                setError(null);
                              }}
                              className={`btn-press flex min-w-0 flex-col items-start rounded-[var(--radius-sm)] border px-3 py-2 text-left transition-colors ${
                                selected
                                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-deep)] ring-2 ring-[var(--accent-ring)]"
                                  : "border-[var(--border-strong)]/70 bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent-border)]"
                              }`}
                            >
                              <span className="font-mono text-xs font-semibold tabular-nums">
                                {sameTz
                                  ? slot.labelUtcPlus1
                                  : slot.labelVisitor}
                              </span>
                              {!sameTz && (
                                <span className="mt-0.5 font-mono text-[10px] tabular-nums text-[var(--ink-muted)]">
                                  {slot.labelUtcPlus1}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Attendee Details Form */}
              <form
                onSubmit={handleBookSubmit}
                noValidate
                className="space-y-4 border-t border-[var(--border-hairline)] pt-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--ink-primary)]">
                    3. Your Details &amp; Interview Context
                  </span>
                  {selectedSlot ? (
                    <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-[var(--accent-deep)]">
                      <Clock size={11} weight="bold" aria-hidden="true" className="shrink-0" />
                      <span className="truncate">{selectedSlot.fullLabelUtcPlus1}</span>
                    </span>
                  ) : (
                    <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                      Select a slot above to continue
                    </span>
                  )}
                </div>

                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  className="hidden"
                  aria-hidden="true"
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <label
                      htmlFor="book-name"
                      className="text-xs font-semibold text-[var(--ink-primary)]"
                    >
                      Your Name <span className="text-[var(--accent)]">*</span>
                    </label>
                    <input
                      id="book-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Adaeze Okafor"
                      className="w-full min-w-0 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:ring-3 focus:ring-[var(--accent-ring)] focus:outline-none"
                    />
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <label
                      htmlFor="book-email"
                      className="text-xs font-semibold text-[var(--ink-primary)]"
                    >
                      Work Email <span className="text-[var(--accent)]">*</span>
                    </label>
                    <input
                      id="book-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="w-full min-w-0 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:ring-3 focus:ring-[var(--accent-ring)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex min-w-0 flex-col gap-1.5">
                  <label
                    htmlFor="book-company"
                    className="text-xs font-semibold text-[var(--ink-primary)]"
                  >
                    Company / Team{" "}
                    <span className="font-normal text-[var(--ink-muted)]">
                      (optional)
                    </span>
                  </label>
                  <input
                    id="book-company"
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Organization or Hiring Team"
                    className="w-full min-w-0 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:ring-3 focus:ring-[var(--accent-ring)] focus:outline-none"
                  />
                </div>

                <div className="flex min-w-0 flex-col gap-1.5">
                  <label
                    htmlFor="book-notes"
                    className="text-xs font-semibold text-[var(--ink-primary)]"
                  >
                    Agenda, Role, or Technical Scope
                  </label>
                  <textarea
                    id="book-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Share role details, interview format, or technical topics to cover..."
                    className="w-full min-w-0 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:ring-3 focus:ring-[var(--accent-ring)] focus:outline-none"
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-3 text-xs font-medium text-[var(--status-danger)]"
                  >
                    <WarningCircle
                      size={15}
                      weight="bold"
                      className="mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="break-words">{error}</span>
                  </div>
                )}

                <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--ink-muted)]">
                    <LockKey size={12} weight="bold" aria-hidden="true" className="shrink-0" />
                    Relayed privately for confirmation · Pending hold
                  </p>
                  <button
                    type="submit"
                    disabled={submitting || !selectedSlot}
                    className="btn-press inline-flex w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] bg-[var(--bg-inverse)] px-5 py-2.5 text-sm font-medium text-[var(--ink-inverse)] hover:bg-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                  >
                    <CalendarCheck size={15} weight="bold" aria-hidden="true" />
                    <span>
                      {submitting
                        ? "Holding Slot..."
                        : "Request Interview Hold"}
                    </span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
