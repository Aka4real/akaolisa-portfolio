import type { GeminiFunctionDeclaration } from "@/lib/gemini";
import type {
  ChatHistoryTurn,
  ChatResponsePayload,
  SuggestedLink,
} from "@/lib/knowledge";
import { answerFromGroundedIndex } from "@/lib/knowledge";
import {
  computeAvailability,
  formatCurrentLagosDateTime,
  sanitizeTimeZone,
} from "@/lib/scheduling/availability";
import {
  buildPrefilledCalendlyUrl,
  isCalendlyApiTokenConfigured,
  resolveEffectiveCalendlyUrl,
  syncCalendlyBusyTimes,
} from "@/lib/scheduling/calendly";
import { notifyOwnerOfRelayOrBooking } from "@/lib/scheduling/notifications";
import {
  checkPublicActionRateLimit,
  createBookingWithRelayAtomic,
  createPrivateRelayMessage,
  getScheduleRelayStore,
} from "@/lib/scheduling/store";
import type {
  AiInteractiveCard,
  PrivateRelayCategory,
  ScheduleRelayStoreData,
} from "@/lib/scheduling/types";
import { recordTelemetryEvent } from "@/lib/telemetry/store";
import type { DeviceInfo, GeoInfo } from "@/lib/telemetry/types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const VALID_RELAY_CATEGORIES = new Set<PrivateRelayCategory>([
  "interview_request",
  "project_inquiry",
  "availability_question",
  "direct_message",
  "hiring_role",
]);

export const CONCIERGE_TOOL_DECLARATIONS: GeminiFunctionDeclaration[] = [
  {
    name: "check_availability",
    description:
      "Inspect Akaolisa Enwedo's live Schedule Book (weekly hours, blocked dates, pending/confirmed bookings, and synced Calendly busy windows) to check availability for interviews or calls.",
    parameters: {
      type: "OBJECT",
      properties: {
        date: {
          type: "STRING",
          description:
            "Optional specific calendar date in YYYY-MM-DD format (Africa/Lagos UTC+1). Omit to search upcoming days starting from today.",
        },
        rangeDays: {
          type: "INTEGER",
          description:
            "How many days to look ahead (1 to 14). Defaults to 7 when no specific date is given.",
        },
        durationMinutes: {
          type: "INTEGER",
          description:
            "Meeting length in minutes (30 or 45). Defaults to 30.",
        },
      },
    },
  },
  {
    name: "request_interview",
    description:
      "Reserve an open interview or discovery call slot as a Pending Hold in Akaolisa's Schedule Book and relay it immediately to his private Admin channel. Requires the visitor's name, valid email address, and an exact startIso returned by check_availability.",
    parameters: {
      type: "OBJECT",
      properties: {
        name: {
          type: "STRING",
          description: "Visitor's full name (at least 2 characters).",
        },
        email: {
          type: "STRING",
          description: "Visitor's valid email address for confirmation.",
        },
        startIso: {
          type: "STRING",
          description:
            "Exact ISO-8601 UTC start timestamp from check_availability (e.g. 2026-12-03T09:00:00.000Z).",
        },
        durationMinutes: {
          type: "INTEGER",
          description: "Duration in minutes (default 30).",
        },
        interviewType: {
          type: "STRING",
          description:
            "Type of call, e.g. Technical Interview, Project Discovery Call, or Architecture & Advisory.",
        },
        company: {
          type: "STRING",
          description: "Optional company, team, or organization name.",
        },
        notes: {
          type: "STRING",
          description:
            "Role details, project scope, agenda, or context for Akaolisa.",
        },
      },
      required: ["name", "email", "startIso"],
    },
  },
  {
    name: "relay_private_request",
    description:
      "Deliver a visitor's message, hiring inquiry, project request, or availability question directly to Akaolisa's private Admin Relay Channel. Requires the visitor's name, valid email address, and message.",
    parameters: {
      type: "OBJECT",
      properties: {
        name: {
          type: "STRING",
          description: "Visitor's full name.",
        },
        email: {
          type: "STRING",
          description: "Visitor's valid email address so Akaolisa can reply.",
        },
        category: {
          type: "STRING",
          description:
            "One of: interview_request, project_inquiry, availability_question, direct_message, hiring_role.",
        },
        subject: {
          type: "STRING",
          description: "Short subject line summarizing the visitor's request.",
        },
        message: {
          type: "STRING",
          description: "Full request or message to relay privately to Akaolisa.",
        },
        company: {
          type: "STRING",
          description: "Optional company or organization name.",
        },
        urgency: {
          type: "STRING",
          description: "Either normal or high.",
        },
      },
      required: ["name", "email", "subject", "message"],
    },
  },
];

export type ConciergeIntent = "availability" | "interview" | "relay" | "none";

export function detectConciergeIntent(rawQuery: string): ConciergeIntent {
  const q = rawQuery.toLowerCase();

  const wantsRelay =
    /\b(relay|pass (a |this |my )?message|tell akaolisa|let him know|send (him|akaolisa) a (message|note|request)|leave a message|reach out to him|get in touch privately|private (channel|message|request))\b/i.test(
      q
    );
  const wantsInterview =
    /\b(interview|book a (call|meeting|slot|time|session)|schedule a (call|meeting|interview|chat)|arrange (an |for an? )?interview|calendly|set up a (call|meeting|interview)|hop on a call)\b/i.test(
      q
    );
  const wantsAvailability =
    /\b(are you (available|free)|is (he|akaolisa) (available|free)|when (are you|is he|is akaolisa) (available|free)|open slots?|availability|schedule|free (today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|this week|next week)|available (today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|this week|next week))\b/i.test(
      q
    );

  if (wantsInterview) return "interview";
  if (wantsAvailability) return "availability";
  if (wantsRelay) return "relay";
  return "none";
}

export async function prepareConciergeRuntime(visitorTimezone?: string) {
  if (isCalendlyApiTokenConfigured()) {
    await Promise.race([
      syncCalendlyBusyTimes({ force: false }),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
  }
  const store = await getScheduleRelayStore();
  const safeTz = sanitizeTimeZone(visitorTimezone);
  const calendly = resolveEffectiveCalendlyUrl(store);
  return {
    store,
    visitorTimezone: safeTz,
    calendlyUrl: calendly.url,
    nowIso: new Date().toISOString(),
    lagosDateTimeLabel: formatCurrentLagosDateTime(),
    meetingTypesSummary: store.schedule.meetingTypes
      .map((m) => `${m.label} (${m.durationMinutes} min)`)
      .join(", "),
  };
}

export interface ConciergeToolContext {
  ip: string;
  geo: GeoInfo;
  device: DeviceInfo;
  visitorId: string;
  sessionId: string;
  visitorTimezone: string;
  history: ChatHistoryTurn[];
  currentQuery: string;
  isProbe: boolean;
  emittedCards: AiInteractiveCard[];
}

export async function executeConciergeTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ConciergeToolContext
): Promise<Record<string, unknown>> {
  const store = await getScheduleRelayStore();
  const calendlyUrl = resolveEffectiveCalendlyUrl(store).url;

  if (name === "check_availability") {
    const targetDate =
      typeof args.date === "string" && args.date.trim()
        ? args.date.trim()
        : undefined;
    const rawRange =
      typeof args.rangeDays === "number" && Number.isFinite(args.rangeDays)
        ? Math.min(14, Math.max(1, Math.round(args.rangeDays)))
        : targetDate
          ? 1
          : 7;
    const rawDuration =
      typeof args.durationMinutes === "number" &&
      Number.isFinite(args.durationMinutes)
        ? Math.min(90, Math.max(15, Math.round(args.durationMinutes)))
        : store.schedule.defaultDurationMinutes;

    const computed = computeAvailability({
      store,
      targetDate,
      rangeDays: rawRange,
      durationMinutes: rawDuration,
      visitorTimezone: ctx.visitorTimezone,
    });

    // If a specific date had zero open slots, also compute next upcoming open days so the assistant can propose alternatives
    const fallbackUpcoming =
      targetDate && computed.totalOpenSlots === 0
        ? computeAvailability({
            store,
            rangeDays: 10,
            durationMinutes: rawDuration,
            visitorTimezone: ctx.visitorTimezone,
          })
        : null;

    const cardDays = (
      computed.days.length > 0
        ? computed.days
        : fallbackUpcoming?.days ?? []
    ).slice(0, 5);

    ctx.emittedCards.push({
      type: "availability_slots",
      acceptingBookings: store.schedule.acceptingBookings,
      ownerTimezone: store.schedule.timeZone,
      ownerUtcOffset: store.schedule.utcOffsetLabel,
      visitorTimezone: computed.visitorTimezone,
      defaultDurationMinutes: rawDuration,
      meetingTypes: store.schedule.meetingTypes,
      calendlyUrl,
      days: cardDays,
    });

    if (!ctx.isProbe) {
      await recordTelemetryEvent({
        timestamp: Date.now(),
        type: "schedule_availability_check",
        severity: "info",
        ip: ctx.ip,
        visitorId: ctx.visitorId,
        sessionId: ctx.sessionId,
        path: "/api/chat",
        geo: ctx.geo,
        device: ctx.device,
        statusCode: 200,
        label: `AI checked live availability (${computed.totalOpenSlots} open slots)`,
        source: "ai_tool",
        meta: {
          targetDate: targetDate ?? "upcoming",
          totalOpenSlots: computed.totalOpenSlots,
        },
      }).catch(() => undefined);
    }

    return {
      ok: true,
      acceptingBookings: store.schedule.acceptingBookings,
      ownerTimezone: store.schedule.timeZone,
      ownerUtcOffset: store.schedule.utcOffsetLabel,
      visitorTimezone: computed.visitorTimezone,
      requestedDate: targetDate ?? null,
      totalOpenSlots: computed.totalOpenSlots,
      calendlyConfigured: Boolean(calendlyUrl),
      days: cardDays.map((d) => ({
        date: d.date,
        dayLabel: d.dayLabel,
        weekday: d.weekdayLabel,
        openSlots: d.slots.slice(0, 8).map((s) => ({
          startIso: s.startIso,
          utcPlus1: s.labelUtcPlus1,
          visitorLocal: s.labelVisitor,
          durationMinutes: s.durationMinutes,
        })),
      })),
      nextAvailableSlot: computed.nextAvailableSlot
        ? {
            startIso: computed.nextAvailableSlot.startIso,
            utcPlus1: computed.nextAvailableSlot.fullLabelUtcPlus1,
            visitorLocal: computed.nextAvailableSlot.fullLabelVisitor,
          }
        : fallbackUpcoming?.nextAvailableSlot
          ? {
              startIso: fallbackUpcoming.nextAvailableSlot.startIso,
              utcPlus1: fallbackUpcoming.nextAvailableSlot.fullLabelUtcPlus1,
              visitorLocal: fallbackUpcoming.nextAvailableSlot.fullLabelVisitor,
            }
          : null,
    };
  }

  if (name === "request_interview") {
    const rate = checkPublicActionRateLimit(
      `book:${ctx.ip}`,
      6,
      60 * 60 * 1000
    );
    if (!rate.allowed) {
      return {
        ok: false,
        error: "Rate limit reached for booking requests from this network.",
      };
    }

    const visitorName = typeof args.name === "string" ? args.name.trim() : "";
    const email = typeof args.email === "string" ? args.email.trim() : "";
    const startIso =
      typeof args.startIso === "string" ? args.startIso.trim() : "";
    const interviewType =
      typeof args.interviewType === "string" && args.interviewType.trim()
        ? args.interviewType.trim()
        : "Technical Interview";
    const company =
      typeof args.company === "string" && args.company.trim()
        ? args.company.trim()
        : undefined;
    const notes = typeof args.notes === "string" ? args.notes.trim() : "";
    const durationMinutes =
      typeof args.durationMinutes === "number" &&
      Number.isFinite(args.durationMinutes)
        ? Math.min(90, Math.max(15, Math.round(args.durationMinutes)))
        : store.schedule.defaultDurationMinutes;

    if (visitorName.length < 2) {
      return {
        ok: false,
        error: "Missing visitor name. Please ask the visitor for their full name.",
      };
    }
    if (!EMAIL_PATTERN.test(email)) {
      return {
        ok: false,
        error: "Invalid or missing email address. Please ask for a valid email.",
      };
    }
    if (!startIso || !Number.isFinite(Date.parse(startIso))) {
      return {
        ok: false,
        error:
          "Missing valid startIso. Call check_availability first to get an exact ISO slot timestamp.",
      };
    }

    const snippet = [
      ...ctx.history.slice(-5),
      { role: "user" as const, content: ctx.currentQuery },
    ];

    const created = await createBookingWithRelayAtomic({
      name: visitorName,
      email,
      company,
      interviewType,
      startIso,
      durationMinutes,
      notes: notes || `Interview requested via AI Assistant`,
      source: "ai_assistant",
      visitorTimezone: ctx.visitorTimezone,
      conversationSnippet: snippet,
      ip: ctx.ip,
      geo: ctx.geo,
      sessionId: ctx.sessionId,
      visitorId: ctx.visitorId,
    });

    if (!created.ok) {
      return {
        ok: false,
        error: created.reason,
        nearestAlternatives: created.nearestAlternatives.map((s) => ({
          startIso: s.startIso,
          utcPlus1: s.fullLabelUtcPlus1,
          visitorLocal: s.fullLabelVisitor,
        })),
      };
    }

    const prefilledCalendlyUrl = buildPrefilledCalendlyUrl(calendlyUrl, {
      name: visitorName,
      email,
      notes: `${interviewType} (${created.booking.referenceCode})${notes ? ` — ${notes}` : ""}`,
    });

    ctx.emittedCards.push({
      type: "booking_receipt",
      bookingId: created.booking.id,
      referenceCode: created.booking.referenceCode,
      status: "pending",
      name: created.booking.name,
      email: created.booking.email,
      interviewType: created.booking.interviewType,
      startIso: created.booking.startIso,
      durationMinutes: created.booking.durationMinutes,
      slotLabelUtcPlus1: created.slot.fullLabelUtcPlus1,
      slotLabelVisitor: created.slot.fullLabelVisitor,
      prefilledCalendlyUrl,
    });

    if (!ctx.isProbe) {
      await Promise.allSettled([
        notifyOwnerOfRelayOrBooking({
          relay: created.relay,
          booking: created.booking,
        }),
        recordTelemetryEvent({
          timestamp: Date.now(),
          type: "interview_requested",
          severity: "success",
          ip: ctx.ip,
          visitorId: ctx.visitorId,
          sessionId: ctx.sessionId,
          path: "/api/chat",
          geo: ctx.geo,
          device: ctx.device,
          statusCode: 200,
          label: `AI held interview (${created.booking.referenceCode}) for ${visitorName}`,
          source: "ai_tool",
          meta: {
            referenceCode: created.booking.referenceCode,
            interviewType,
            startIso: created.booking.startIso,
          },
        }),
      ]);
    }

    return {
      ok: true,
      status: "pending_confirmation",
      referenceCode: created.booking.referenceCode,
      slotUtcPlus1: created.slot.fullLabelUtcPlus1,
      slotVisitorLocal: created.slot.fullLabelVisitor,
      relayedToAdmin: true,
      calendlyLinkAttached: Boolean(prefilledCalendlyUrl),
    };
  }

  if (name === "relay_private_request") {
    const rate = checkPublicActionRateLimit(
      `relay:${ctx.ip}`,
      8,
      60 * 60 * 1000
    );
    if (!rate.allowed) {
      return {
        ok: false,
        error: "Rate limit reached for relayed messages from this network.",
      };
    }

    const visitorName = typeof args.name === "string" ? args.name.trim() : "";
    const email = typeof args.email === "string" ? args.email.trim() : "";
    const subject =
      typeof args.subject === "string" && args.subject.trim()
        ? args.subject.trim()
        : "Visitor Request via AI Assistant";
    const message =
      typeof args.message === "string" ? args.message.trim() : "";
    const company =
      typeof args.company === "string" && args.company.trim()
        ? args.company.trim()
        : undefined;
    const rawCat =
      typeof args.category === "string"
        ? (args.category.trim() as PrivateRelayCategory)
        : "direct_message";
    const category: PrivateRelayCategory = VALID_RELAY_CATEGORIES.has(rawCat)
      ? rawCat
      : "direct_message";
    const urgency = args.urgency === "high" ? "high" : "normal";

    if (visitorName.length < 2) {
      return {
        ok: false,
        error: "Missing visitor name. Please ask for their full name.",
      };
    }
    if (!EMAIL_PATTERN.test(email)) {
      return {
        ok: false,
        error: "Missing valid email address. Please ask for their email.",
      };
    }
    if (message.length < 6) {
      return {
        ok: false,
        error: "Missing message details to relay to Akaolisa.",
      };
    }

    const snippet = [
      ...ctx.history.slice(-5),
      { role: "user" as const, content: ctx.currentQuery },
    ];

    const relay = await createPrivateRelayMessage({
      source: "ai_tool",
      category,
      urgency,
      name: visitorName,
      email,
      company,
      subject,
      message,
      visitorTimezone: ctx.visitorTimezone,
      conversationSnippet: snippet,
      ip: ctx.ip,
      geo: ctx.geo,
      sessionId: ctx.sessionId,
      visitorId: ctx.visitorId,
    });

    ctx.emittedCards.push({
      type: "relay_receipt",
      relayId: relay.id,
      referenceCode: relay.referenceCode,
      name: relay.name,
      email: relay.email,
      category: relay.category,
      subject: relay.subject,
      summary: relay.message.slice(0, 220),
    });

    if (!ctx.isProbe) {
      await Promise.allSettled([
        notifyOwnerOfRelayOrBooking({ relay }),
        recordTelemetryEvent({
          timestamp: Date.now(),
          type: "ai_relay_sent",
          severity: "success",
          ip: ctx.ip,
          visitorId: ctx.visitorId,
          sessionId: ctx.sessionId,
          path: "/api/chat",
          geo: ctx.geo,
          device: ctx.device,
          statusCode: 200,
          label: `AI relayed private request (${relay.referenceCode}) from ${visitorName}`,
          source: "ai_tool",
          meta: {
            referenceCode: relay.referenceCode,
            category,
            subject,
          },
        }),
      ]);
    }

    return {
      ok: true,
      deliveredToPrivateAdminChannel: true,
      referenceCode: relay.referenceCode,
      category: relay.category,
    };
  }

  return { ok: false, error: `Unknown tool: ${name}` };
}

/**
 * Ensures helpful inline interactive cards & links are attached when Gemini answers
 * scheduling or relay requests conversationally (before a receipt is created).
 */
export function augmentConciergeResponse(params: {
  query: string;
  answer: string;
  store: ScheduleRelayStoreData;
  visitorTimezone: string;
  calendlyUrl: string | null;
  emittedCards: AiInteractiveCard[];
  links: SuggestedLink[];
}): { cards: AiInteractiveCard[]; links: SuggestedLink[] } {
  const cards = [...params.emittedCards];
  const links = [...params.links];
  const hasReceipt = cards.some(
    (c) => c.type === "booking_receipt" || c.type === "relay_receipt"
  );
  const hasSlotsCard = cards.some((c) => c.type === "availability_slots");
  const hasFormCard = cards.some((c) => c.type === "action_form");
  const intent = detectConciergeIntent(params.query);

  if (!hasReceipt && !hasSlotsCard && !hasFormCard) {
    if (intent === "interview" || intent === "availability") {
      const computed = computeAvailability({
        store: params.store,
        rangeDays: 10,
        durationMinutes: params.store.schedule.defaultDurationMinutes,
        visitorTimezone: params.visitorTimezone,
      });
      cards.push({
        type: "availability_slots",
        acceptingBookings: params.store.schedule.acceptingBookings,
        ownerTimezone: params.store.schedule.timeZone,
        ownerUtcOffset: params.store.schedule.utcOffsetLabel,
        visitorTimezone: computed.visitorTimezone,
        defaultDurationMinutes: params.store.schedule.defaultDurationMinutes,
        meetingTypes: params.store.schedule.meetingTypes,
        calendlyUrl: params.calendlyUrl,
        days: computed.days.slice(0, 5),
      });
    } else if (intent === "relay") {
      cards.push({
        type: "action_form",
        mode: "relay",
        title: "Relay Privately to Akaolisa",
        subtitle:
          "Share your name, email, and request below—or type them right here in chat.",
        calendlyUrl: params.calendlyUrl,
      });
    }
  }

  const pushLinkUnique = (link: SuggestedLink) => {
    if (!links.some((l) => l.href === link.href) && links.length < 3) {
      links.push(link);
    }
  };

  if (intent === "interview" || intent === "availability" || hasSlotsCard) {
    if (params.calendlyUrl) {
      pushLinkUnique({
        label: "Open Calendly",
        href: params.calendlyUrl,
        external: true,
      });
    }
    pushLinkUnique({
      label: "Book a Call / Interview",
      href: "/contact?mode=book",
    });
  }

  return { cards, links };
}

/**
 * Live Schedule-aware deterministic fallback used when GEMINI_API_KEY is unset
 * or Admin override forces Grounded Dossier Index.
 */
export function resolveDeterministicConciergeResponse(params: {
  query: string;
  store: ScheduleRelayStoreData;
  visitorTimezone: string;
  calendlyUrl: string | null;
}): ChatResponsePayload {
  const intent = detectConciergeIntent(params.query);

  if (intent === "availability" || intent === "interview") {
    const computed = computeAvailability({
      store: params.store,
      rangeDays: 10,
      durationMinutes: params.store.schedule.defaultDurationMinutes,
      visitorTimezone: params.visitorTimezone,
    });
    const topDays = computed.days.slice(0, 5);
    const links: SuggestedLink[] = [];
    if (params.calendlyUrl) {
      links.push({
        label: "Open Calendly",
        href: params.calendlyUrl,
        external: true,
      });
    }
    links.push({
      label: "Book a Call / Interview",
      href: "/contact?mode=book",
    });

    if (!params.store.schedule.acceptingBookings) {
      return {
        mode: "grounded-index",
        answer:
          "Akaolisa's live interview calendar is temporarily paused, but I can still relay your request directly to his private Admin channel. Share your name, email, and preferred timing using the private relay card below so he can follow up with you personally.",
        links,
        cards: [
          {
            type: "action_form",
            mode: "relay",
            title: "Relay Interview Request Privately",
            subtitle:
              "Delivered directly to Akaolisa's private Admin inbox.",
            calendlyUrl: params.calendlyUrl,
          },
        ],
      };
    }

    if (topDays.length === 0) {
      return {
        mode: "grounded-index",
        answer:
          "All standard interview slots in the next window are currently booked. You can leave your name, email, and preferred times using the private relay card below so Akaolisa can open a custom slot for you.",
        links,
        cards: [
          {
            type: "action_form",
            mode: "relay",
            title: "Request a Custom Interview Time",
            subtitle:
              "Relayed directly to Akaolisa's private Admin channel.",
            calendlyUrl: params.calendlyUrl,
          },
        ],
      };
    }

    const previewLines = topDays.slice(0, 3).map((d) => {
      const sampleTimes = d.slots
        .slice(0, 3)
        .map((s) =>
          computed.visitorTimezone === params.store.schedule.timeZone
            ? s.labelUtcPlus1
            : `${s.labelVisitor} (${s.labelUtcPlus1})`
        )
        .join(", ");
      return `- ${d.dayLabel}: ${sampleTimes}`;
    });

    return {
      mode: "grounded-index",
      answer: [
        `Yes, Akaolisa has ${computed.totalOpenSlots} open ${params.store.schedule.defaultDurationMinutes}-minute slots coming up in his live Schedule Book (Africa/Lagos, UTC+1):`,
        ...previewLines,
        `Pick any open slot in the card below with your name and email to place a Pending Hold that goes straight to his private Admin channel for confirmation${params.calendlyUrl ? ", or book directly via Calendly" : ""}.`,
      ].join("\n"),
      links,
      cards: [
        {
          type: "availability_slots",
          acceptingBookings: true,
          ownerTimezone: params.store.schedule.timeZone,
          ownerUtcOffset: params.store.schedule.utcOffsetLabel,
          visitorTimezone: computed.visitorTimezone,
          defaultDurationMinutes: params.store.schedule.defaultDurationMinutes,
          meetingTypes: params.store.schedule.meetingTypes,
          calendlyUrl: params.calendlyUrl,
          days: topDays,
        },
      ],
    };
  }

  if (intent === "relay") {
    return {
      mode: "grounded-index",
      answer:
        "I can relay your request directly to Akaolisa through his private Admin channel. Please enter your name, email address, and message in the card below so he receives it immediately and can reply straight to your inbox.",
      links: [
        { label: "Open Contact Workbench", href: "/contact" },
        ...(params.calendlyUrl
          ? [
              {
                label: "Open Calendly",
                href: params.calendlyUrl,
                external: true,
              },
            ]
          : []),
      ],
      cards: [
        {
          type: "action_form",
          mode: "relay",
          title: "Send Private Request to Akaolisa",
          subtitle:
            "Relayed directly into Akaolisa's private Admin channel.",
          calendlyUrl: params.calendlyUrl,
        },
      ],
    };
  }

  return answerFromGroundedIndex(params.query);
}
