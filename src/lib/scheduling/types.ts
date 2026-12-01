import type { GeoInfo } from "@/lib/telemetry/types";

export type DayOfWeekIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface WeeklyDayRule {
  dayOfWeek: DayOfWeekIndex; // 0 = Sun, 1 = Mon ... 6 = Sat
  enabled: boolean;
  start: string; // "HH:mm" in owner's timezone (Africa/Lagos UTC+1)
  end: string; // "HH:mm" in owner's timezone (Africa/Lagos UTC+1)
}

export interface DateAvailabilityOverride {
  date: string; // "YYYY-MM-DD" in Africa/Lagos
  unavailable: boolean;
  start?: string; // optional custom "HH:mm"
  end?: string; // optional custom "HH:mm"
  note?: string;
}

export interface MeetingTypeOption {
  id: string;
  label: string;
  durationMinutes: number;
  description: string;
}

export interface ScheduleConfig {
  acceptingBookings: boolean;
  timeZone: string; // "Africa/Lagos"
  utcOffsetMinutes: number; // 60 (UTC+1)
  utcOffsetLabel: string; // "UTC+1"
  defaultDurationMinutes: number;
  bufferMinutes: number;
  minNoticeHours: number;
  horizonDays: number;
  weeklyRules: WeeklyDayRule[];
  dateOverrides: Record<string, DateAvailabilityOverride>;
  meetingTypes: MeetingTypeOption[];
  calendlyUrlOverride?: string;
  defaultMeetingLocation?: string;
  updatedAt: number;
}

export type InterviewBookingStatus =
  | "pending"
  | "confirmed"
  | "declined"
  | "cancelled"
  | "completed"
  | "manual_block";

export type InterviewBookingSource =
  | "ai_assistant"
  | "contact_page"
  | "admin_manual";

export interface InterviewBooking {
  id: string;
  referenceCode: string;
  createdAt: number;
  updatedAt: number;
  status: InterviewBookingStatus;
  source: InterviewBookingSource;
  startIso: string;
  endIso: string;
  durationMinutes: number;
  visitorTimezone?: string;
  interviewType: string;
  name: string;
  email: string;
  company?: string;
  notes: string;
  meetingLink?: string;
  adminNote?: string;
  relayMessageId?: string;
  ip: string;
  geo: GeoInfo;
  sessionId?: string;
  visitorId?: string;
}

export type PrivateRelayCategory =
  | "interview_request"
  | "project_inquiry"
  | "availability_question"
  | "direct_message"
  | "hiring_role";

export type PrivateRelayStatus = "unread" | "read" | "replied" | "archived";

export type PrivateRelaySource = "ai_tool" | "ai_card" | "contact_booking";

export interface PrivateRelayReplyLog {
  id: string;
  timestamp: number;
  body: string;
  delivery: "resend" | "mailto_logged";
  sentBy: string;
}

export interface ConversationSnippetTurn {
  role: "user" | "assistant";
  content: string;
}

export interface PrivateRelayMessage {
  id: string;
  referenceCode: string;
  timestamp: number;
  updatedAt: number;
  status: PrivateRelayStatus;
  source: PrivateRelaySource;
  category: PrivateRelayCategory;
  urgency: "normal" | "high";
  name: string;
  email: string;
  company?: string;
  subject: string;
  message: string;
  linkedBookingId?: string;
  preferredWindow?: string;
  visitorTimezone?: string;
  conversationSnippet: ConversationSnippetTurn[];
  adminNote: string;
  replies: PrivateRelayReplyLog[];
  ip: string;
  geo: GeoInfo;
  sessionId?: string;
  visitorId?: string;
}

export interface CalendlyBusyWindow {
  startIso: string;
  endIso: string;
  source: "calendly_busy" | "calendly_event";
  label?: string;
}

export interface CalendlySyncState {
  lastSyncedAt: number | null;
  lastError: string | null;
  userUri?: string;
  userName?: string;
  schedulingUrlFromApi?: string;
  busyWindows: CalendlyBusyWindow[];
}

export interface ScheduleRelayStoreData {
  schemaVersion: number;
  createdAt: number;
  updatedAt: number;
  schedule: ScheduleConfig;
  bookings: InterviewBooking[];
  relayMessages: PrivateRelayMessage[];
  calendlySync: CalendlySyncState;
}

export interface AvailabilitySlot {
  startIso: string;
  endIso: string;
  durationMinutes: number;
  dateLagos: string; // "YYYY-MM-DD" in Africa/Lagos
  labelUtcPlus1: string; // e.g., "10:00 AM UTC+1"
  fullLabelUtcPlus1: string; // e.g., "Thu, Dec 3 · 10:00 AM UTC+1"
  labelVisitor: string; // e.g., "4:00 AM EST"
  fullLabelVisitor: string;
  visitorTimezone: string;
}

export interface AvailabilityDayGroup {
  date: string; // "YYYY-MM-DD" in Africa/Lagos
  dayLabel: string; // e.g., "Thu, Dec 3"
  weekdayLabel: string; // e.g., "Thursday"
  slots: AvailabilitySlot[];
}

export interface PublicAvailabilityPayload {
  acceptingBookings: boolean;
  ownerTimezone: string;
  ownerUtcOffset: string;
  visitorTimezone: string;
  defaultDurationMinutes: number;
  bufferMinutes: number;
  minNoticeHours: number;
  horizonDays: number;
  meetingTypes: MeetingTypeOption[];
  calendlyUrl: string | null;
  calendlyEmbedUrl: string | null;
  days: AvailabilityDayGroup[];
  totalOpenSlots: number;
  nextAvailableSlot: AvailabilitySlot | null;
  checkedAtIso: string;
}

export interface ScheduleRelaySummaryCounts {
  unreadRelays: number;
  pendingBookings: number;
  confirmedUpcoming: number;
  acceptingBookings: boolean;
  calendlyConfigured: boolean;
}

export interface AdminScheduleRelaySnapshot {
  generatedAt: number;
  schedule: ScheduleConfig;
  bookings: InterviewBooking[];
  relayMessages: PrivateRelayMessage[];
  calendly: {
    effectiveUrl: string | null;
    embedUrl: string | null;
    urlSource: "admin" | "env" | "calendly_api" | "none";
    envUrlConfigured: boolean;
    apiTokenConfigured: boolean;
    syncState: CalendlySyncState;
  };
  resendConfigured: boolean;
  storage: {
    driver: "upstash-redis" | "local-disk" | "tmp-disk" | "memory-only";
    label: string;
    durable: boolean;
    distributed: boolean;
    location: string;
    lastSavedAt: number | null;
    lastError: string | null;
  };
  upcomingPreview: AvailabilityDayGroup[];
  counts: ScheduleRelaySummaryCounts;
}

/* -------------------------------------------------------------------------- */
/*  AI Assistant Inline Interactive Card Contracts                            */
/* -------------------------------------------------------------------------- */

export type AiInteractiveCard =
  | {
      type: "availability_slots";
      acceptingBookings: boolean;
      ownerTimezone: string;
      ownerUtcOffset: string;
      visitorTimezone: string;
      defaultDurationMinutes: number;
      meetingTypes: MeetingTypeOption[];
      calendlyUrl?: string | null;
      days: AvailabilityDayGroup[];
    }
  | {
      type: "action_form";
      mode: "interview" | "relay";
      title?: string;
      subtitle?: string;
      prefilledSlot?: AvailabilitySlot;
      prefilledName?: string;
      prefilledEmail?: string;
      prefilledTopic?: string;
      calendlyUrl?: string | null;
      meetingTypes?: MeetingTypeOption[];
    }
  | {
      type: "booking_receipt";
      bookingId: string;
      referenceCode: string;
      status: "pending";
      name: string;
      email: string;
      interviewType: string;
      startIso: string;
      durationMinutes: number;
      slotLabelUtcPlus1: string;
      slotLabelVisitor?: string;
      prefilledCalendlyUrl?: string | null;
    }
  | {
      type: "relay_receipt";
      relayId: string;
      referenceCode: string;
      name: string;
      email: string;
      category: PrivateRelayCategory;
      subject: string;
      summary: string;
    };
