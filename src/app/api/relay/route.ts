import { NextResponse } from "next/server";
import { notifyOwnerOfRelayOrBooking } from "@/lib/scheduling/notifications";
import {
  checkPublicActionRateLimit,
  createPrivateRelayMessage,
} from "@/lib/scheduling/store";
import type {
  ConversationSnippetTurn,
  PrivateRelayCategory,
} from "@/lib/scheduling/types";
import { extractClientIp, parseUserAgent } from "@/lib/telemetry/ip";
import {
  isIpBlocked,
  recordTelemetryEvent,
  resolveGeoWithCache,
} from "@/lib/telemetry/store";

export const dynamic = "force-dynamic";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RELAY_RATE_WINDOW_MS = 60 * 60 * 1000;
const RELAY_RATE_MAX = 8;

const VALID_CATEGORIES = new Set<PrivateRelayCategory>([
  "interview_request",
  "project_inquiry",
  "availability_question",
  "direct_message",
  "hiring_role",
]);

interface RelayRequestBody {
  name?: string;
  email?: string;
  company?: string;
  category?: PrivateRelayCategory;
  urgency?: "normal" | "high";
  subject?: string;
  message?: string;
  preferredWindow?: string;
  visitorTimezone?: string;
  conversationSnippet?: unknown;
  companyWebsite?: string; // honeypot
  visitorId?: string;
  sessionId?: string;
}

function sanitizeSnippet(raw: unknown): ConversationSnippetTurn[] {
  if (!Array.isArray(raw)) return [];
  const out: ConversationSnippetTurn[] = [];
  for (const item of raw.slice(-6)) {
    if (!item || typeof item !== "object") continue;
    const obj = item as { role?: unknown; content?: unknown };
    if (obj.role !== "user" && obj.role !== "assistant") continue;
    if (typeof obj.content !== "string") continue;
    const content = obj.content.trim().slice(0, 600);
    if (content) out.push({ role: obj.role, content });
  }
  return out;
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  const ip = extractClientIp(request.headers);
  const ua = request.headers.get("user-agent") ?? "";

  if (await isIpBlocked(ip)) {
    return NextResponse.json(
      { error: "Unable to relay requests from this IP address." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as RelayRequestBody;
    const device = parseUserAgent(ua);
    const geo = await resolveGeoWithCache(ip, request.headers);
    const visitorId =
      typeof body.visitorId === "string" && body.visitorId.trim()
        ? body.visitorId.trim().slice(0, 64)
        : `srv_v_${ip.replace(/[^a-zA-Z0-9]/g, "")}`;
    const sessionId =
      typeof body.sessionId === "string" && body.sessionId.trim()
        ? body.sessionId.trim().slice(0, 64)
        : `srv_s_${ip.replace(/[^a-zA-Z0-9]/g, "")}_${Math.floor(Date.now() / 1_800_000)}`;

    // Silent drop for honeypot spam
    if (body.companyWebsite && body.companyWebsite.trim().length > 0) {
      await recordTelemetryEvent({
        timestamp: Date.now(),
        type: "security_event",
        severity: "warn",
        ip,
        visitorId,
        sessionId,
        path: "/api/relay",
        geo,
        device,
        statusCode: 200,
        latencyMs: Date.now() - startedAt,
        label: "Private relay honeypot spam silently dropped",
        source: "honeypot",
      });
      return NextResponse.json({ ok: true, referenceCode: "OXK-RLY-0000" });
    }

    const name = (body.name ?? "").trim();
    const email = (body.email ?? "").trim();
    const message = (body.message ?? "").trim();
    const subject =
      (body.subject ?? "").trim().slice(0, 160) ||
      "Direct Request via AI Assistant";
    const company = (body.company ?? "").trim().slice(0, 120) || undefined;
    const category: PrivateRelayCategory =
      body.category && VALID_CATEGORIES.has(body.category)
        ? body.category
        : "direct_message";

    if (name.length < 2) {
      return NextResponse.json(
        { error: "Please share your name (at least 2 characters)." },
        { status: 400 }
      );
    }
    if (!EMAIL_PATTERN.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address so Akaolisa can reply." },
        { status: 400 }
      );
    }
    if (message.length < 8) {
      return NextResponse.json(
        { error: "Please include a short note (at least 8 characters)." },
        { status: 400 }
      );
    }

    const rate = checkPublicActionRateLimit(
      `relay:${ip}`,
      RELAY_RATE_MAX,
      RELAY_RATE_WINDOW_MS
    );
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Rate limit reached. Please try again in ${Math.ceil(
            rate.retryAfterSeconds / 60
          )} minute(s).`,
        },
        { status: 429 }
      );
    }

    const relay = await createPrivateRelayMessage({
      source: "ai_card",
      category,
      urgency: body.urgency === "high" ? "high" : "normal",
      name,
      email,
      company,
      subject,
      message,
      preferredWindow: body.preferredWindow,
      visitorTimezone: body.visitorTimezone,
      conversationSnippet: sanitizeSnippet(body.conversationSnippet),
      ip,
      geo,
      sessionId,
      visitorId,
    });

    await Promise.allSettled([
      notifyOwnerOfRelayOrBooking({ relay }),
      recordTelemetryEvent({
        timestamp: Date.now(),
        type: "ai_relay_sent",
        severity: "success",
        ip,
        visitorId,
        sessionId,
        path: "/api/relay",
        geo,
        device,
        statusCode: 200,
        latencyMs: Date.now() - startedAt,
        label: `Private relay (${relay.referenceCode}) from ${name} (${category})`,
        source: "ai_card",
        meta: {
          referenceCode: relay.referenceCode,
          category,
          subject,
        },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      relayId: relay.id,
      referenceCode: relay.referenceCode,
      category: relay.category,
      subject: relay.subject,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process private relay payload." },
      { status: 400 }
    );
  }
}
