"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  CalendarCheck,
  CheckCircle,
  Clock,
  LockKey,
  PaperPlaneTilt,
  WarningCircle,
} from "@phosphor-icons/react";
import type { ChatHistoryTurn } from "@/lib/knowledge";
import type {
  AiInteractiveCard,
  AvailabilitySlot,
  PrivateRelayCategory,
} from "@/lib/scheduling/types";
import {
  getClientTelemetryIds,
  trackTelemetryEvent,
} from "@/lib/telemetry/client";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface AssistantInteractiveCardsProps {
  cards: AiInteractiveCard[];
  visitorTimezone: string;
  conversationSnippet: ChatHistoryTurn[];
  onCardSubmitted?: (summaryText: string) => void;
}

function trackCalendlyClick(source: string) {
  trackTelemetryEvent({
    type: "calendly_click",
    severity: "success",
    label: `Clicked Calendly booking link from ${source}`,
    source,
  });
}

function BookingReceiptCardView({
  card,
}: {
  card: Extract<AiInteractiveCard, { type: "booking_receipt" }>;
}) {
  return (
    <div className="mt-3 rounded-[var(--radius-sm)] border border-[var(--status-positive-border)] bg-[var(--status-positive-bg)]/70 p-3 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-[var(--status-positive)]">
          <CheckCircle size={15} weight="bold" aria-hidden="true" />
          <span>Interview Slot Held (Pending Confirmation)</span>
        </div>
        <span className="rounded border border-[var(--status-positive-border)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--ink-primary)]">
          {card.referenceCode}
        </span>
      </div>

      <div className="mt-2 space-y-1 text-[11.5px] text-[var(--ink-primary)]">
        <p>
          <span className="font-mono text-[10.5px] text-[var(--ink-muted)]">
            TYPE:{" "}
          </span>
          <span className="font-medium">
            {card.interviewType} ({card.durationMinutes} min)
          </span>
        </p>
        <p>
          <span className="font-mono text-[10.5px] text-[var(--ink-muted)]">
            UTC+1:{" "}
          </span>
          <span className="font-mono font-medium">{card.slotLabelUtcPlus1}</span>
        </p>
        {card.slotLabelVisitor &&
          card.slotLabelVisitor !== card.slotLabelUtcPlus1 && (
            <p>
              <span className="font-mono text-[10.5px] text-[var(--ink-muted)]">
                LOCAL:{" "}
              </span>
              <span className="font-mono font-medium">
                {card.slotLabelVisitor}
              </span>
            </p>
          )}
        <p className="text-[11px] text-[var(--ink-secondary)]">
          Relayed privately to Akaolisa&apos;s Admin channel for{" "}
          <span className="font-medium text-[var(--ink-primary)]">
            {card.name}
          </span>{" "}
          ({card.email}).
        </p>
      </div>

      {card.prefilledCalendlyUrl && (
        <a
          href={card.prefilledCalendlyUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackCalendlyClick("ai_booking_receipt")}
          className="btn-press mt-2.5 inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] border border-[var(--accent-border)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--accent-deep)] hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-white"
        >
          <CalendarCheck size={13} weight="bold" aria-hidden="true" />
          <span>Also Open Prefilled Calendly</span>
          <ArrowUpRight size={11} weight="bold" aria-hidden="true" />
        </a>
      )}
    </div>
  );
}

function RelayReceiptCardView({
  card,
}: {
  card: Extract<AiInteractiveCard, { type: "relay_receipt" }>;
}) {
  return (
    <div className="mt-3 rounded-[var(--radius-sm)] border border-[var(--status-positive-border)] bg-[var(--status-positive-bg)]/70 p-3 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-[var(--status-positive)]">
          <LockKey size={14} weight="bold" aria-hidden="true" />
          <span>Relayed to Private Admin Channel</span>
        </div>
        <span className="rounded border border-[var(--status-positive-border)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--ink-primary)]">
          {card.referenceCode}
        </span>
      </div>
      <p className="mt-1.5 text-[11.5px] font-medium text-[var(--ink-primary)]">
        {card.subject}
      </p>
      <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
        Sent on behalf of <span className="font-medium">{card.name}</span> (
        {card.email}). Akaolisa will follow up directly.
      </p>
    </div>
  );
}

function AvailabilitySlotsCardView({
  card,
  visitorTimezone,
  conversationSnippet,
  onCardSubmitted,
}: {
  card: Extract<AiInteractiveCard, { type: "availability_slots" }>;
  visitorTimezone: string;
  conversationSnippet: ChatHistoryTurn[];
  onCardSubmitted?: (summaryText: string) => void;
}) {
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(
    null
  );
  const [interviewType, setInterviewType] = useState(
    card.meetingTypes[0]?.label ?? "Technical Interview"
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Extract<
    AiInteractiveCard,
    { type: "booking_receipt" }
  > | null>(null);

  if (receipt) {
    return <BookingReceiptCardView card={receipt} />;
  }

  const activeDay = card.days[selectedDayIdx] ?? card.days[0];
  const sameTz = card.visitorTimezone === card.ownerTimezone;

  async function handleHoldSlot(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSlot) return;
    setError(null);

    if (name.trim().length < 2) {
      setError("Please enter your name (at least 2 characters).");
      return;
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError("Please enter a valid email address.");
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
          interviewType,
          startIso: selectedSlot.startIso,
          durationMinutes: selectedSlot.durationMinutes,
          notes: notes.trim(),
          source: "ai_assistant",
          visitorTimezone,
          conversationSnippet,
          companyWebsite: honeypot,
          visitorId,
          sessionId,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        booking?: {
          id: string;
          referenceCode: string;
          name: string;
          email: string;
          interviewType: string;
          startIso: string;
          durationMinutes: number;
          slotLabelUtcPlus1: string;
          slotLabelVisitor?: string;
        };
        prefilledCalendlyUrl?: string | null;
      };

      if (!res.ok || !data.ok || !data.booking) {
        setError(data.error || "Unable to reserve that slot right now.");
        return;
      }

      const nextReceipt: Extract<AiInteractiveCard, { type: "booking_receipt" }> =
        {
          type: "booking_receipt",
          bookingId: data.booking.id,
          referenceCode: data.booking.referenceCode,
          status: "pending",
          name: data.booking.name,
          email: data.booking.email,
          interviewType: data.booking.interviewType,
          startIso: data.booking.startIso,
          durationMinutes: data.booking.durationMinutes,
          slotLabelUtcPlus1: data.booking.slotLabelUtcPlus1,
          slotLabelVisitor: data.booking.slotLabelVisitor,
          prefilledCalendlyUrl: data.prefilledCalendlyUrl,
        };
      setReceipt(nextReceipt);
      onCardSubmitted?.(
        `Submitted Pending Interview Hold (${data.booking.referenceCode}) for ${data.booking.slotLabelUtcPlus1} as ${data.booking.name} (${data.booking.email}).`
      );
    } catch {
      setError("Network error reserving slot. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-3 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2">
        <div className="flex items-center gap-1.5">
          <CalendarCheck
            size={14}
            weight="bold"
            className="text-[var(--accent)]"
            aria-hidden="true"
          />
          <span className="font-semibold text-[var(--ink-primary)]">
            Live Schedule Book
          </span>
        </div>
        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--ink-muted)]">
          <Clock size={11} weight="bold" aria-hidden="true" />
          {sameTz
            ? card.ownerUtcOffset
            : `${card.visitorTimezone.split("/").pop()?.replace(/_/g, " ")} · ${card.ownerUtcOffset}`}
        </span>
      </div>

      {!card.acceptingBookings || card.days.length === 0 ? (
        <p className="mt-2.5 text-[11.5px] text-[var(--ink-secondary)]">
          No open instant slots are listed right now. Share your name, email,
          and preferred window in chat and I&apos;ll relay it privately to
          Akaolisa.
        </p>
      ) : (
        <>
          {/* Day selector pills */}
          <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
            {card.days.map((day, idx) => {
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
                  className={`btn-press shrink-0 rounded-[var(--radius-xs)] border px-2 py-1 font-mono text-[10.5px] font-medium ${
                    active
                      ? "border-[var(--bg-inverse)] bg-[var(--bg-inverse)] text-[var(--ink-inverse)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {day.dayLabel}
                </button>
              );
            })}
          </div>

          {/* Open time slots for active day */}
          {activeDay && (
            <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {activeDay.slots.slice(0, 9).map((slot) => {
                const isSelected = selectedSlot?.startIso === slot.startIso;
                return (
                  <button
                    key={slot.startIso}
                    type="button"
                    onClick={() => {
                      setSelectedSlot(slot);
                      setError(null);
                    }}
                    className={`btn-press flex flex-col items-start rounded-[var(--radius-xs)] border px-2 py-1.5 text-left transition-colors ${
                      isSelected
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-deep)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent-border)]"
                    }`}
                  >
                    <span className="font-mono text-[10.5px] font-semibold tabular-nums">
                      {sameTz ? slot.labelUtcPlus1 : slot.labelVisitor}
                    </span>
                    {!sameTz && (
                      <span className="font-mono text-[9.5px] tabular-nums text-[var(--ink-muted)]">
                        {slot.labelUtcPlus1}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Inline quick hold form when a slot is clicked */}
          {selectedSlot && (
            <form
              onSubmit={handleHoldSlot}
              className="mt-3 space-y-2 rounded-[var(--radius-xs)] border border-[var(--accent-border)] bg-[var(--bg-surface)] p-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10.5px] font-semibold text-[var(--accent-deep)]">
                  Hold {selectedSlot.fullLabelUtcPlus1}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedSlot(null)}
                  className="font-mono text-[10px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  Change
                </button>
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

              {card.meetingTypes.length > 0 && (
                <select
                  value={interviewType}
                  onChange={(e) => setInterviewType(e.target.value)}
                  className="w-full rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
                >
                  {card.meetingTypes.map((mt) => (
                    <option key={mt.id} value={mt.label}>
                      {mt.label} ({mt.durationMinutes}m)
                    </option>
                  ))}
                </select>
              )}

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your Name *"
                  className="w-full rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Work Email *"
                  className="w-full rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Role, company, or agenda (optional)"
                className="w-full rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
              />

              {error && (
                <p className="flex items-center gap-1 text-[11px] font-medium text-[var(--status-danger)]">
                  <WarningCircle size={13} weight="bold" aria-hidden="true" />
                  <span>{error}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-press inline-flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-xs)] bg-[var(--bg-inverse)] px-3 py-2 font-mono text-[11px] font-medium text-[var(--ink-inverse)] hover:bg-[var(--accent)] disabled:opacity-50"
              >
                <CalendarCheck size={13} weight="bold" aria-hidden="true" />
                <span>
                  {submitting
                    ? "Holding Slot..."
                    : "Request Pending Interview Hold"}
                </span>
              </button>
            </form>
          )}
        </>
      )}

      {card.calendlyUrl && (
        <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border-hairline)] pt-2">
          <span className="font-mono text-[10px] text-[var(--ink-muted)]">
            Prefer instant Calendly?
          </span>
          <a
            href={card.calendlyUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackCalendlyClick("ai_slots_card")}
            className="inline-flex items-center gap-1 font-mono text-[10.5px] font-semibold text-[var(--accent-deep)] hover:underline"
          >
            <span>Open Calendly</span>
            <ArrowUpRight size={11} weight="bold" aria-hidden="true" />
          </a>
        </div>
      )}
    </div>
  );
}

function InlineRelayFormCardView({
  card,
  visitorTimezone,
  conversationSnippet,
  onCardSubmitted,
}: {
  card: Extract<AiInteractiveCard, { type: "action_form" }>;
  visitorTimezone: string;
  conversationSnippet: ChatHistoryTurn[];
  onCardSubmitted?: (summaryText: string) => void;
}) {
  const [name, setName] = useState(card.prefilledName ?? "");
  const [email, setEmail] = useState(card.prefilledEmail ?? "");
  const [category, setCategory] = useState<PrivateRelayCategory>(
    card.mode === "interview" ? "interview_request" : "direct_message"
  );
  const [subject, setSubject] = useState(card.prefilledTopic ?? "");
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Extract<
    AiInteractiveCard,
    { type: "relay_receipt" }
  > | null>(null);

  if (receipt) {
    return <RelayReceiptCardView card={receipt} />;
  }

  async function handleRelaySubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Please enter your name (at least 2 characters).");
      return;
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (message.trim().length < 8) {
      setError("Please include a short note (at least 8 characters).");
      return;
    }

    setSubmitting(true);
    try {
      const { visitorId, sessionId } = getClientTelemetryIds();
      const res = await fetch("/api/relay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          category,
          subject: subject.trim() || "Direct Request via AI Assistant",
          message: message.trim(),
          visitorTimezone,
          conversationSnippet,
          companyWebsite: honeypot,
          visitorId,
          sessionId,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        relayId?: string;
        referenceCode?: string;
        category?: PrivateRelayCategory;
        subject?: string;
      };

      if (!res.ok || !data.ok || !data.relayId || !data.referenceCode) {
        setError(data.error || "Unable to relay your request right now.");
        return;
      }

      const nextReceipt: Extract<AiInteractiveCard, { type: "relay_receipt" }> =
        {
          type: "relay_receipt",
          relayId: data.relayId,
          referenceCode: data.referenceCode,
          name: name.trim(),
          email: email.trim(),
          category: data.category ?? category,
          subject: data.subject ?? (subject.trim() || "Direct Request"),
          summary: message.trim().slice(0, 220),
        };
      setReceipt(nextReceipt);
      onCardSubmitted?.(
        `Relayed private request (${data.referenceCode}) to Akaolisa's Admin channel on behalf of ${name.trim()} (${email.trim()}).`
      );
    } catch {
      setError("Network error sending relay. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleRelaySubmit}
      className="mt-3 space-y-2 rounded-[var(--radius-sm)] border border-[var(--accent-border)] bg-[var(--bg-canvas)] p-3 text-xs"
    >
      <div className="flex items-center gap-1.5">
        <LockKey
          size={14}
          weight="bold"
          className="text-[var(--accent)]"
          aria-hidden="true"
        />
        <span className="font-semibold text-[var(--ink-primary)]">
          {card.title || "Relay Privately to Akaolisa"}
        </span>
      </div>
      {card.subtitle && (
        <p className="text-[11px] text-[var(--ink-muted)]">{card.subtitle}</p>
      )}

      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        className="hidden"
        aria-hidden="true"
      />

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your Name *"
          className="w-full rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your Email *"
          className="w-full rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as PrivateRelayCategory)}
          className="w-full rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
        >
          <option value="direct_message">Direct Message</option>
          <option value="interview_request">Interview Request</option>
          <option value="hiring_role">Hiring / Role Inquiry</option>
          <option value="project_inquiry">Project Scope</option>
          <option value="availability_question">Availability Question</option>
        </select>
        <input
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Short subject"
          className="w-full rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
      </div>

      <textarea
        rows={3}
        required
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="What should I pass along to Akaolisa?"
        className="w-full rounded-[var(--radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
      />

      {error && (
        <p className="flex items-center gap-1 text-[11px] font-medium text-[var(--status-danger)]">
          <WarningCircle size={13} weight="bold" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="btn-press inline-flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-xs)] bg-[var(--bg-inverse)] px-3 py-2 font-mono text-[11px] font-medium text-[var(--ink-inverse)] hover:bg-[var(--accent)] disabled:opacity-50"
      >
        <PaperPlaneTilt size={13} weight="bold" aria-hidden="true" />
        <span>{submitting ? "Relaying..." : "Relay Privately to Akaolisa"}</span>
      </button>
    </form>
  );
}

export function AssistantInteractiveCards({
  cards,
  visitorTimezone,
  conversationSnippet,
  onCardSubmitted,
}: AssistantInteractiveCardsProps) {
  if (!cards || cards.length === 0) return null;

  return (
    <div className="space-y-2">
      {cards.map((card, idx) => {
        if (card.type === "availability_slots") {
          return (
            <AvailabilitySlotsCardView
              key={`avail-${idx}`}
              card={card}
              visitorTimezone={visitorTimezone}
              conversationSnippet={conversationSnippet}
              onCardSubmitted={onCardSubmitted}
            />
          );
        }
        if (card.type === "action_form") {
          return (
            <InlineRelayFormCardView
              key={`form-${idx}`}
              card={card}
              visitorTimezone={visitorTimezone}
              conversationSnippet={conversationSnippet}
              onCardSubmitted={onCardSubmitted}
            />
          );
        }
        if (card.type === "booking_receipt") {
          return <BookingReceiptCardView key={card.bookingId} card={card} />;
        }
        if (card.type === "relay_receipt") {
          return <RelayReceiptCardView key={card.relayId} card={card} />;
        }
        return null;
      })}
    </div>
  );
}
