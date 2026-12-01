import { PROFILE } from "@/data/profile";
import {
  buildIcsContent,
  formatTimeForTimeZone,
  formatUtcPlus1Full,
} from "./availability";
import type { InterviewBooking, PrivateRelayMessage } from "./types";

export function isResendConfigured(): boolean {
  return Boolean((process.env.RESEND_API_KEY ?? "").trim());
}

function getResendEndpoints() {
  const apiKey = (process.env.RESEND_API_KEY ?? "").trim();
  const fromEmail =
    process.env.CONTACT_FROM_EMAIL ||
    "Akaolisa Portfolio <onboarding@resend.dev>";
  const ownerEmail = process.env.CONTACT_TO_EMAIL || PROFILE.email;
  return { apiKey, fromEmail, ownerEmail };
}

async function sendViaResend(payload: {
  to: string[];
  subject: string;
  text: string;
  replyTo?: string;
  attachments?: Array<{ filename: string; content: string }>;
}): Promise<boolean> {
  const { apiKey, fromEmail } = getResendEndpoints();
  if (!apiKey) return false;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const body: Record<string, unknown> = {
      from: fromEmail,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
    };
    if (payload.replyTo) {
      body.reply_to = payload.replyTo;
    }
    if (payload.attachments && payload.attachments.length > 0) {
      body.attachments = payload.attachments;
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    return res.ok;
  } catch {
    clearTimeout(timeout);
    return false;
  }
}

export async function notifyOwnerOfRelayOrBooking(params: {
  relay: PrivateRelayMessage;
  booking?: InterviewBooking | null;
}): Promise<{ delivered: boolean }> {
  const { apiKey, ownerEmail } = getResendEndpoints();
  if (!apiKey) {
    return { delivered: false };
  }

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://www.oxakalabs.xyz"
  ).replace(/\/+$/, "");

  const lines: string[] = [
    params.booking
      ? `NEW INTERVIEW HOLD (${params.booking.referenceCode}) — PENDING YOUR CONFIRMATION`
      : `NEW PRIVATE AI RELAY (${params.relay.referenceCode})`,
    ``,
    `From: ${params.relay.name} <${params.relay.email}>`,
  ];

  if (params.relay.company) {
    lines.push(`Company / Org: ${params.relay.company}`);
  }
  lines.push(`Category: ${params.relay.category}`);
  lines.push(`Subject: ${params.relay.subject}`);

  if (params.booking) {
    const startMs = Date.parse(params.booking.startIso);
    lines.push(
      `Requested Slot (UTC+1): ${formatUtcPlus1Full(startMs)} (${params.booking.durationMinutes} min)`
    );
    if (params.booking.visitorTimezone) {
      lines.push(
        `Visitor Local Time: ${formatTimeForTimeZone(startMs, params.booking.visitorTimezone).fullLabel} (${params.booking.visitorTimezone})`
      );
    }
    lines.push(`Interview Type: ${params.booking.interviewType}`);
  }

  lines.push(``, `Message / Notes:`, params.relay.message);

  if (params.relay.conversationSnippet.length > 0) {
    lines.push(``, `Recent AI Conversation Context:`);
    for (const turn of params.relay.conversationSnippet.slice(-4)) {
      lines.push(
        `[${turn.role.toUpperCase()}] ${turn.content.slice(0, 260)}`
      );
    }
  }

  lines.push(
    ``,
    `Review & Confirm in Admin Mission Control: ${siteUrl}/admin`
  );

  const subjectPrefix = params.booking
    ? `[Interview Hold · ${params.booking.referenceCode}]`
    : `[AI Relay · ${params.relay.referenceCode}]`;

  const delivered = await sendViaResend({
    to: [ownerEmail],
    replyTo: params.relay.email,
    subject: `${subjectPrefix} ${params.relay.name}: ${params.relay.subject}`,
    text: lines.join("\n"),
  });

  return { delivered };
}

export async function sendVisitorBookingStatusEmail(params: {
  booking: InterviewBooking;
  action: "confirmed" | "declined";
  adminMessage?: string;
  meetingLink?: string;
  calendlyUrl?: string | null;
}): Promise<{
  emailSent: boolean;
  mailtoUrl: string;
  subject: string;
  plainBody: string;
}> {
  const startMs = Date.parse(params.booking.startIso);
  const utcPlus1Label = formatUtcPlus1Full(startMs);
  const visitorLabel = params.booking.visitorTimezone
    ? formatTimeForTimeZone(startMs, params.booking.visitorTimezone).fullLabel
    : utcPlus1Label;

  const isConfirmed = params.action === "confirmed";
  const subject = isConfirmed
    ? `Confirmed: ${params.booking.interviewType} with ${PROFILE.displayName} (${params.booking.referenceCode})`
    : `Reschedule Request: ${params.booking.interviewType} with ${PROFILE.displayName} (${params.booking.referenceCode})`;

  const lines: string[] = [`Hi ${params.booking.name},`, ``];

  if (isConfirmed) {
    lines.push(
      `Your ${params.booking.interviewType} (${params.booking.durationMinutes} min) with ${PROFILE.displayName} is confirmed.`,
      ``,
      `When (UTC+1): ${utcPlus1Label}`,
      `Your Local Time: ${visitorLabel}`,
      `Reference: ${params.booking.referenceCode}`
    );
    const link = params.meetingLink || params.booking.meetingLink;
    if (link) {
      lines.push(`Location / Meeting Link: ${link}`);
    }
  } else {
    lines.push(
      `Thank you for reaching out. Unfortunately, the requested slot (${utcPlus1Label} / ${visitorLabel}) is no longer available and has been released.`
    );
    if (params.calendlyUrl) {
      lines.push(
        ``,
        `You can pick another open time directly on Calendly here:`,
        params.calendlyUrl
      );
    } else {
      lines.push(
        ``,
        `Please reply with an alternative window or pick another open slot on ${PROFILE.studio.primaryUrl}/contact?mode=book.`
      );
    }
  }

  if (params.adminMessage?.trim()) {
    lines.push(``, `Note from ${PROFILE.displayName}:`, params.adminMessage.trim());
  }

  lines.push(
    ``,
    `Best regards,`,
    `${PROFILE.displayName}`,
    `${PROFILE.studio.name} · ${PROFILE.email}`
  );

  const plainBody = lines.join("\n");
  const mailtoUrl = `mailto:${params.booking.email}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(plainBody)}`;

  const attachments = isConfirmed
    ? [
        {
          filename: `akaolisa-interview-${params.booking.referenceCode.toLowerCase()}.ics`,
          content: Buffer.from(
            buildIcsContent({
              ...params.booking,
              meetingLink: params.meetingLink || params.booking.meetingLink,
            }),
            "utf8"
          ).toString("base64"),
        },
      ]
    : undefined;

  const emailSent = params.booking.email
    ? await sendViaResend({
        to: [params.booking.email],
        replyTo: PROFILE.email,
        subject,
        text: plainBody,
        attachments,
      })
    : false;

  return {
    emailSent,
    mailtoUrl,
    subject,
    plainBody,
  };
}

export async function sendVisitorRelayReplyEmail(params: {
  relay: PrivateRelayMessage;
  replyBody: string;
}): Promise<{
  emailSent: boolean;
  mailtoUrl: string;
  subject: string;
  plainBody: string;
}> {
  const subject = `Re: ${params.relay.subject} (${params.relay.referenceCode})`;
  const plainBody = [
    `Hi ${params.relay.name},`,
    ``,
    params.replyBody.trim(),
    ``,
    `Best regards,`,
    `${PROFILE.displayName}`,
    `${PROFILE.studio.name} · ${PROFILE.email}`,
  ].join("\n");

  const mailtoUrl = `mailto:${params.relay.email}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(plainBody)}`;

  const emailSent = params.relay.email
    ? await sendViaResend({
        to: [params.relay.email],
        replyTo: PROFILE.email,
        subject,
        text: plainBody,
      })
    : false;

  return {
    emailSent,
    mailtoUrl,
    subject,
    plainBody,
  };
}
