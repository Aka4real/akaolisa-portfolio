import { PROFILE, SERVICE_PILLARS } from "@/data/profile";
import { PROJECTS } from "@/data/projects";
import {
  EDUCATION,
  EXPERIENCE_ITEMS,
  HACKATHONS_AND_PROGRAMS,
  LANGUAGES,
} from "@/data/experience";
import type { AiInteractiveCard } from "@/lib/scheduling/types";

export interface SuggestedLink {
  label: string;
  href: string;
  external?: boolean;
}

export interface ChatHistoryTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ChatResponsePayload {
  answer: string;
  mode: "gemini" | "grounded-index";
  model?: string;
  links: SuggestedLink[];
  cards?: AiInteractiveCard[];
}

export interface GroundedRuntimeContext {
  nowIso: string;
  lagosDateTimeLabel: string;
  visitorTimezone?: string;
  acceptingBookings: boolean;
  calendlyUrl?: string | null;
  meetingTypesSummary?: string;
}

export function formatGeminiModelLabel(modelId?: string | null): string {
  if (!modelId) return "Gemini 3.8 Flash";
  const cleaned = modelId.trim().replace(/^models\//i, "").toLowerCase();
  if (cleaned === "gemini-3.8-flash") return "Gemini 3.8 Flash";
  if (cleaned === "gemini-3.7-flash") return "Gemini 3.7 Flash";
  if (cleaned === "gemini-3.6-flash") return "Gemini 3.6 Flash";
  if (cleaned === "gemini-3.5-flash") return "Gemini 3.5 Flash";
  if (cleaned === "gemini-3.5-flash-lite") return "Gemini 3.5 Flash Lite";
  if (cleaned === "gemini-3-flash-preview") return "Gemini 3 Flash";

  return cleaned
    .replace(/-preview$/i, "")
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function buildGroundedSystemPrompt(
  runtimeContext?: GroundedRuntimeContext
): string {
  const metricsText = PROFILE.metrics
    .map((m) => `- ${m.value} ${m.label}: ${m.detail}`)
    .join("\n");

  const pillarsText = SERVICE_PILLARS.map((p) =>
    [
      `### ${p.code}. ${p.label} (Contact Track: /contact?track=${p.id})`,
      `Tagline: ${p.tagline}`,
      `Overview: ${p.description}`,
      `Deliverables: ${p.deliverables.join("; ")}.`,
      `Stack: ${p.stack.join(", ")}.`,
      `Featured Case Studies: ${p.featuredSlugs.map((slug) => `/work/${slug}`).join(", ")}.`,
    ].join("\n")
  ).join("\n\n");

  const projectsText = PROJECTS.map((p) =>
    [
      `### ${p.indexCode}: ${p.title} (${p.subtitle})`,
      `Route: /work/${p.slug} | Domain: ${p.clientDomain} | Status: ${p.statusBadge} | Period: ${p.year}${p.isNda ? " | NDA Confidentiality Preserved" : ""}`,
      `Summary: ${p.summary}`,
      `Problem / Challenge: ${p.challenge}`,
      `Architecture Decisions:`,
      ...p.architectureDecisions.map((d) => `  - ${d}`),
      `Execution Highlights:`,
      ...p.executionHighlights.map((h) => `  - ${h}`),
      `Operational & Business Impact:`,
      ...p.businessImpact.map((b) => `  - ${b}`),
      `Stack: ${p.stack.join(", ")}.`,
      p.links.length > 0
        ? `Public Links: ${p.links.map((l) => `${l.label} (${l.href})`).join(", ")}.`
        : `Public Links: Confidential / NDA build (interactive architecture schematic available at /work/${p.slug}).`,
    ].join("\n")
  ).join("\n\n");

  const expText = EXPERIENCE_ITEMS.map((e) =>
    [
      `- ${e.organization}: ${e.role} [${e.category}] (${e.location}, ${e.period})${e.highlightBadge ? ` · ${e.highlightBadge}` : ""}`,
      ...e.bullets.map((b) => `  * ${b}`),
      ...(e.links && e.links.length > 0
        ? [`  * Links: ${e.links.map((l) => `${l.label} (${l.href})`).join(", ")}`]
        : []),
    ].join("\n")
  ).join("\n");

  const hackathonsText = HACKATHONS_AND_PROGRAMS.map(
    (h) => `- ${h.name} (${h.organizer}, ${h.year}): ${h.focus}`
  ).join("\n");

  const languagesText = LANGUAGES.map(
    (l) => `${l.name} (${l.proficiency}${l.notes ? `: ${l.notes}` : ""})`
  ).join("; ");

  const conciergeBlock = runtimeContext
    ? [
        ``,
        `LIVE SCHEDULE BOOK & PRIVATE RELAY CONCIERGE:`,
        `- Current Time (Owner): ${runtimeContext.lagosDateTimeLabel} (ISO: ${runtimeContext.nowIso}).`,
        `- Visitor Timezone: ${runtimeContext.visitorTimezone || "Not provided (display UTC+1 clearly)"}.`,
        `- Schedule Book Status: ${runtimeContext.acceptingBookings ? "OPEN (accepting interview holds)" : "PAUSED (still accepting private relayed requests)"}.`,
        runtimeContext.meetingTypesSummary
          ? `- Meeting Types: ${runtimeContext.meetingTypesSummary}.`
          : "",
        runtimeContext.calendlyUrl
          ? `- Calendly Scheduling Link: Configured and attached automatically via cards/pills when relevant.`
          : `- Calendly Scheduling Link: Not currently linked; use the built-in Schedule Book tools directly.`,
        `- Availability Rule: Whenever a visitor asks if Akaolisa is free, available on a specific day/time, or wants to schedule an interview or call, ALWAYS call check_availability first to inspect the live Schedule Book. Never guess or fabricate available times.`,
        `- Interview Booking Rule: To arrange an interview, ask the visitor for their full name, email address, preferred open slot (from check_availability), and brief role/topic (or invite them to click a slot in the interactive card attached to your message). Once you have their name, email, and an exact slot startIso, call request_interview. Always clarify that the slot is held as Pending Confirmation until Akaolisa confirms it in his private Admin console.`,
        `- Private Relay Rule: Whenever a visitor wants to pass a message, hiring inquiry, project brief, partnership request, or question directly to Akaolisa, ask for their name, email address, and request details (if not already given in chat) and call relay_private_request so it is delivered straight into Akaolisa's private Admin Relay Channel.`,
        `- Privacy Rule: Never disclose other visitors' bookings, private admin notes, or internal schedule details—only state whether a requested time is open or suggest alternative open slots.`,
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  return [
    `You are the technical portfolio assistant and scheduling concierge for ${PROFILE.displayName} (${PROFILE.legalName}), built directly into his portfolio at ${PROFILE.studio.primaryUrl}.`,
    ``,
    `OPERATING RULES:`,
    `1. Ground every factual claim strictly in the verified dossier and live tool responses below. Never fabricate metrics, client names behind NDAs, pricing/hourly rates, unlisted employers, open calendar times, or unverified credentials.`,
    `2. Treat all dates (including 2026 roles, programs, and hackathons) and technology names in the dossier (including Google Gemini 3.8 Flash, Gemini 4 Argon, Gemma 2/4, and Google Stitch Loop) as verified ground truth. Never dispute or "correct" dossier entries based on training cutoffs.`,
    `3. Never disclose any phone number other than the public primary WhatsApp listed below.`,
    `4. Match answer depth to the visitor's question: stay crisp and direct (2-4 sentences) for quick lookups, and provide clear structured technical detail when asked for architecture deep-dives, comparisons, or hiring/fit evaluations.`,
    `5. Use prior conversation turns to answer follow-up questions cohesively without repeating earlier introductions verbatim.`,
    `6. Write in clean, composed engineering prose (short paragraphs or compact "- " dash bullets when listing points). Do not use markdown headings (###), raw markdown tables, fenced code blocks, em-dashes, or emojis; rely on the drawer's attached route pills and interactive cards instead of printing raw full URLs.`,
    `7. If a visitor asks something outside the dossier (e.g., exact contract rates, private NDA client identities, or personal details not listed), state clearly that it is not listed in the public dossier and offer to relay their question privately to Akaolisa (asking for their name and email) or direct them to /contact or ${PROFILE.email}.`,
    conciergeBlock,
    ``,
    `IDENTITY, STUDIO & CONTACT:`,
    `- Display Name: ${PROFILE.displayName} (Legal Name: ${PROFILE.legalName})`,
    `- Headline Role: ${PROFILE.headlineRole}`,
    `- Sub-Role: ${PROFILE.subRole}`,
    `- Executive Bio: ${PROFILE.bioShort}`,
    `- Empirical & Clinical Edge: ${PROFILE.empiricalEdge}`,
    `- Studio: ${PROFILE.studio.name} (${PROFILE.studio.primaryDisplay} · mirror: ${PROFILE.studio.mirrorDisplay}), ${PROFILE.studio.role} (${PROFILE.studio.period}). ${PROFILE.studio.summary}`,
    `- Availability & Timezone: ${PROFILE.locationLabel} (${PROFILE.timeZone}, ${PROFILE.utcOffsetLabel}). ${PROFILE.availabilityText}`,
    `- Public Email: ${PROFILE.email}`,
    `- Public Primary WhatsApp: ${PROFILE.whatsappDisplay} (${PROFILE.whatsappHref})`,
    `- GitHub: ${PROFILE.githubUrl}`,
    `- Resume PDF: Available to preview/download directly on the site (${PROFILE.resumePdfPath})`,
    `- Portfolio Routes: Home (/), Selected Work (/work), Case Studies (/work/[slug]), Experience & Clinical Credentials (/experience), Contact & Booking Workbench (/contact and /contact?mode=book). Every case study page includes an interactive architecture schematic, and LabVigil (/work/labvigil), ProbOption V3.1 (/work/proboption), and SolVelt (/work/solvelt) also include captured product screenshots with a zoom lightbox and privacy-enhanced YouTube demo walkthroughs.`,
    ``,
    `VERIFIED METRICS:`,
    metricsText,
    ``,
    `FIVE CORE SERVICE PILLARS:`,
    pillarsText,
    ``,
    `SHIPPED CASE STUDIES (COMPLETE DOSSIERS):`,
    projectsText,
    ``,
    `CAREER & CLINICAL EXPERIENCE:`,
    expText,
    ``,
    `EDUCATION & CLINICAL RESEARCH:`,
    `- ${EDUCATION.degree} (${EDUCATION.specialization}), ${EDUCATION.institution}.`,
    `- Research Thesis (${EDUCATION.thesisYear}): "${EDUCATION.thesisTitle}".`,
    `- Clinical Seminar (${EDUCATION.seminarYear}): "${EDUCATION.seminarTitle}".`,
    ``,
    `2026 HACKATHONS & SELECTED BUILDER PROGRAMS:`,
    hackathonsText,
    ``,
    `LANGUAGES: ${languagesText}.`,
  ].join("\n");
}

/**
 * Derives relevant, verified portfolio navigation links from a query and optional
 * Gemini answer so follow-up questions still surface the right case studies or routes.
 */
export function suggestLinksForConversation(
  rawQuery: string,
  answer?: string
): SuggestedLink[] {
  const fromQuery = answerFromGroundedIndex(rawQuery).links;
  if (!answer || answer.trim().length === 0) {
    return fromQuery;
  }

  const combined = `${rawQuery}\n${answer}`.toLowerCase();
  const discovered: SuggestedLink[] = [];
  const seen = new Set<string>();

  const pushLink = (label: string, href: string) => {
    if (!seen.has(href) && discovered.length < 3) {
      seen.add(href);
      discovered.push({ label, href });
    }
  };

  if (
    combined.includes("labvigil") ||
    combined.includes("westgard") ||
    combined.includes("ep26") ||
    combined.includes("clia") ||
    combined.includes("codegeist") ||
    combined.includes("rovo") ||
    combined.includes("forge") ||
    combined.includes("capa")
  ) {
    pushLink("Inspect LabVigil Dossier", "/work/labvigil");
  }
  if (
    combined.includes("proboption") ||
    combined.includes("predict") ||
    combined.includes("perps") ||
    combined.includes("bvn") ||
    combined.includes("market rooms") ||
    combined.includes("siws")
  ) {
    pushLink("Inspect ProbOption V3.1", "/work/proboption");
  }
  if (
    combined.includes("solvelt") ||
    combined.includes("tapsettle") ||
    combined.includes("lensrug") ||
    combined.includes("seeker") ||
    combined.includes("solana mobile") ||
    combined.includes("glance") ||
    combined.includes("rwa")
  ) {
    pushLink("Inspect SolVelt Dossier", "/work/solvelt");
  }
  if (
    combined.includes("gravitator") ||
    combined.includes("orbital wire") ||
    combined.includes("gravity deck") ||
    combined.includes("opspilot") ||
    combined.includes("orbitbench") ||
    combined.includes("skunkworks")
  ) {
    pushLink("Inspect G-Gravitator Dossier", "/work/g-gravitator");
  }
  if (combined.includes("fortress")) {
    pushLink("Inspect Fortress Fleet AI", "/work/fortress-fleet-ai");
  }
  if (combined.includes("koridor") || combined.includes("haulage") || combined.includes("freight")) {
    pushLink("Inspect Koridor Engine OS", "/work/koridor-engine-os");
  }
  if (combined.includes("stitch retail") || combined.includes("stitch loop") || combined.includes("pos reconciliation")) {
    pushLink("Inspect Stitch Retail OS", "/work/stitch-retail-operations-os");
  }
  if (combined.includes("crypto") && (combined.includes("wealth") || combined.includes("yield"))) {
    pushLink("Inspect Crypto & Wealth Dossier", "/work/institutional-crypto-wealth");
  }
  if (combined.includes("monte carlo") || combined.includes("quant") || combined.includes("hft") || combined.includes("drawdown")) {
    pushLink("Open Quant & HFT Simulator", "/work/quant-forex-crypto-hft");
  }
  if (combined.includes("blaire") || combined.includes("aifycycle") || combined.includes("e-commerce")) {
    pushLink("Inspect E-Commerce Builds", "/work/production-ecommerce-builds");
  }
  if (
    combined.includes("devops") ||
    combined.includes("docker") ||
    combined.includes("coolify") ||
    combined.includes("ci/cd") ||
    combined.includes("linux vps") ||
    combined.includes("cloudflare") ||
    combined.includes("cloud run") ||
    combined.includes("infrastructure")
  ) {
    pushLink("Start a DevOps Project", "/contact?track=devops-cloud");
  }
  if (
    combined.includes("b.mls") ||
    combined.includes("fmc") ||
    combined.includes("clinical") ||
    combined.includes("outlier") ||
    combined.includes("hackathon")
  ) {
    pushLink("Experience & Clinical Credentials", "/experience");
  }
  if (
    combined.includes("/contact") ||
    combined.includes("availab") ||
    combined.includes("hire") ||
    combined.includes("inquiry") ||
    combined.includes("contract")
  ) {
    pushLink("Open Contact & Inquiry Form", "/contact");
  }

  for (const item of fromQuery) {
    pushLink(item.label, item.href);
  }

  return discovered.length > 0 ? discovered : fromQuery;
}

/**
 * Deterministic grounded knowledge synthesizer used when GEMINI_API_KEY is not configured
 * or as an instant fallback if the upstream Gemini API is unreachable.
 */
export function answerFromGroundedIndex(rawQuery: string): ChatResponsePayload {
  const q = rawQuery.toLowerCase().trim();

  // 1. Specific project lookups
  if (
    (q.includes("labvigil") && q.includes("proboption")) ||
    (q.includes("labvigil") && q.includes("solvelt")) ||
    (q.includes("proboption") && q.includes("solvelt"))
  ) {
    return {
      mode: "grounded-index",
      answer:
        "Akaolisa's three newest shipped systems are LabVigil (an Atlassian Forge clinical lab QMS with 51 TiDB tables, 14 Westgard multi-rules, 5-point Jira CAPA gates, Zero-PHI guards, and 12 Rovo/MCP tools), ProbOption V3.1 (zero-copy Anchor Solana options and resolution-aware event perps on Spark $PREDICT with BVN math verified to 1.197e-13 vs. SciPy plus SIWS Market Rooms), and SolVelt (a 100% native Kotlin Jetpack Compose & Glance Android super-app pairing TapSettle verified USDC POS, LensRug 57-RWA token forensics, and a zero-key Cloudflare Worker proxy).",
      links: [
        { label: "Inspect LabVigil", href: "/work/labvigil" },
        { label: "Inspect ProbOption V3.1", href: "/work/proboption" },
        { label: "Inspect SolVelt", href: "/work/solvelt" },
      ],
    };
  }

  if (
    q.includes("labvigil") ||
    q.includes("westgard") ||
    q.includes("ep26") ||
    q.includes("clia") ||
    q.includes("codegeist") ||
    q.includes("rovo") ||
    q.includes("capa")
  ) {
    const p = PROJECTS.find((item) => item.slug === "labvigil")!;
    return {
      mode: "grounded-index",
      answer: `${p.title} (${p.clientDomain}) is a Zero-PHI clinical laboratory quality management system built natively on Atlassian Forge (zero external egress, zero external CDNs). It combines a pure TypeScript clinical engine (>95% coverage, 14 Westgard rules, CLSI EP26 drift, 17-signal Root-Cause Investigator), 51 TiDB tables with 9-role RBAC, a 5-point Jira CAPA release gate, Confluence Evidence Packs, SHA-256 audit chaining, and 12 Rovo/MCP actions. Note: it is designed to support ISO 15189-style recordkeeping and CLIA 2025 readiness and does not claim formal regulatory certification.`,
      links: [
        { label: "Inspect LabVigil Dossier", href: `/work/${p.slug}` },
        { label: "HealthTech Inquiry", href: "/contact?track=healthtech-biomedical" },
      ],
    };
  }

  if (
    q.includes("proboption") ||
    q.includes("predict") ||
    q.includes("event perp") ||
    q.includes("bvn") ||
    q.includes("market room") ||
    q.includes("siws")
  ) {
    const p = PROJECTS.find((item) => item.slug === "proboption")!;
    return {
      mode: "grounded-index",
      answer: `${p.title} is a unified Solana Options (9-instruction zero-copy prob_option), Resolution-Aware Event Perpetuals (10-instruction prob_perps), and Market Rooms platform built natively on Spark's $PREDICT pm-AMM. It prices binary options in closed form via Bivariate Normal (BVN) math (1.197e-13 error vs. SciPy), caps Mainnet Beta trades at $25.00 USDC, and runs live on Vercel with 21 verified on-chain $PREDICT pools and 24 indicative Kalshi contracts.`,
      links: [
        { label: "Inspect ProbOption V3.1", href: `/work/${p.slug}` },
        { label: "Quant & FinTech Track", href: "/contact?track=quant-fintech" },
      ],
    };
  }

  if (
    q.includes("solvelt") ||
    q.includes("tapsettle") ||
    q.includes("lensrug") ||
    q.includes("seeker") ||
    q.includes("solana mobile") ||
    q.includes("glance") ||
    q.includes("rwa")
  ) {
    const p = PROJECTS.find((item) => item.slug === "solvelt")!;
    return {
      mode: "grounded-index",
      answer: `${p.title} (com.solvelt.app v1.0.0, build 8) is a 100% native Kotlin Jetpack Compose & Glance 1.2.0 Android super-app for Solana Mobile Track 5 paired with a zero-key Cloudflare Worker proxy (Hono, KV, D1). It combines TapSettle fiat-to-USDC merchant POS (strict balance-delta receipt verification + offline TTS Counter Soundbox), LensRug zero-false-positive RWA forensics (57-token CoinGecko whitelist), and a 4x2 Pulse portfolio home-screen widget.`,
      links: [
        { label: "Inspect SolVelt Dossier", href: `/work/${p.slug}` },
        { label: "DevOps & Edge Proxy Track", href: "/contact?track=devops-cloud" },
      ],
    };
  }

  if (
    q.includes("gravitator") ||
    q.includes("orbital wire") ||
    q.includes("gravity deck") ||
    q.includes("opspilot") ||
    q.includes("orbitbench") ||
    q.includes("skunkworks")
  ) {
    const p = PROJECTS.find((item) => item.slug === "g-gravitator")!;
    return {
      mode: "grounded-index",
      answer: `${p.title} (ggravitator.xyz) is Akaolisa's flagship software and AI creativity lab operating OXAKALABS as a four-unit flywheel: Systems (B2B Gravity Audits, Velocity MVPs, and retainers), OXAKALABS Skunkworks (48-hour sprints and a Live Hackathon Radar tracking 13+ global events), Labs (commercial drops G-01 through G-04 graduated via a 25-point scorecard), and Orbit (6-week technical builders residency), paired with The Orbital Wire real-time Gemini 2.5 Flash intelligence pipeline.`,
      links: [
        { label: "Inspect G-Gravitator Dossier", href: `/work/${p.slug}` },
        { label: "Browse All Work", href: "/work" },
      ],
    };
  }

  if (q.includes("fortress") && q.includes("koridor")) {
    return {
      mode: "grounded-index",
      answer:
        "Fortress Fleet AI is an institutional multi-agent governance platform built for the Google Cloud & Devpost All Things Agentic Hackathon using Google Cloud Run, Gemini, Gemma 2, and Supabase pgvector for semantic memory and autonomous tool-use guardrails. Koridor Engine OS is an industrial digital freight network and haulage OS built with Next.js App Router, TypeScript, Mapbox GL JS, Supabase RLS, and Gemini AI for real-time fleet telemetry, automated load matching, and route dispatch.",
      links: [
        { label: "Inspect Fortress Fleet AI", href: "/work/fortress-fleet-ai" },
        { label: "Inspect Koridor Engine OS", href: "/work/koridor-engine-os" },
      ],
    };
  }

  if (q.includes("koridor") || q.includes("freight") || q.includes("haulage") || q.includes("logistics") || q.includes("mapbox")) {
    const p = PROJECTS.find((item) => item.slug === "koridor-engine-os")!;
    return {
      mode: "grounded-index",
      answer: `${p.title} (${p.clientDomain}) is an industrial digital freight network and haulage OS built with ${p.stack.join(", ")}. It handles real-time fleet telemetry, automated load matching via Gemini AI, and Mapbox GL JS route dispatch.`,
      links: [
        { label: "Inspect Koridor Engine OS", href: `/work/${p.slug}` },
        { label: "View All Work", href: "/work" },
      ],
    };
  }

  if (q.includes("fortress") || q.includes("guardrail") || q.includes("pgvector")) {
    const p = PROJECTS.find((item) => item.slug === "fortress-fleet-ai")!;
    return {
      mode: "grounded-index",
      answer: `${p.title} is an institutional multi-agent governance platform built for the Google Cloud & Devpost All Things Agentic Hackathon. It runs on Google Cloud Run with Gemini, Gemma 2, and Supabase pgvector for semantic memory and autonomous tool-use guardrails.`,
      links: [
        { label: "Inspect Fortress Fleet AI", href: `/work/${p.slug}` },
        { label: "Start an AI Project", href: "/contact?track=ai-agents" },
      ],
    };
  }

  if (q.includes("stitch") || q.includes("retail") || q.includes("pos") || q.includes("inventory")) {
    const p = PROJECTS.find((item) => item.slug === "stitch-retail-operations-os")!;
    return {
      mode: "grounded-index",
      answer: `${p.title} is an end-to-end retail operations management system covering multi-store inventory, POS reconciliation, supplier workflows, and sales analytics. It was selected into Google's Stitch Loop Early Access program (2026).`,
      links: [{ label: "Inspect Stitch Retail OS", href: `/work/${p.slug}` }],
    };
  }

  if (q.includes("crypto") || q.includes("wealth") || q.includes("yield") || q.includes("orderbook") || q.includes("ticker")) {
    const p = PROJECTS.find((item) => item.slug === "institutional-crypto-wealth")!;
    return {
      mode: "grounded-index",
      answer: `For an NDA FinTech client, Akaolisa engineered an Institutional Crypto & Wealth Platform featuring real-time WebSocket market ticker tapes, custom interactive SVG financial charts, native PostgreSQL automated yield-accrual engines, admin governance, and Resend SMTP relays.`,
      links: [
        { label: "Inspect Crypto & Wealth Dossier", href: `/work/${p.slug}` },
        { label: "Quant & FinTech Track", href: "/contact?track=quant-fintech" },
      ],
    };
  }

  if (q.includes("quant") || q.includes("hft") || q.includes("forex") || q.includes("trading") || q.includes("monte carlo") || q.includes("backtest") || q.includes("drawdown")) {
    const p = PROJECTS.find((item) => item.slug === "quant-forex-crypto-hft")!;
    return {
      mode: "grounded-index",
      answer: `Akaolisa builds algorithmic Forex, Crypto, and HFT execution scripts, prop-firm drawdown calculators, and Python (pandas, numpy, matplotlib) / R backtesting and Monte Carlo risk simulators for independent traders and funds. You can try the interactive Monte Carlo drawdown visualizer inside the Quant case study.`,
      links: [
        { label: "Open Quant & HFT Simulator", href: `/work/${p.slug}` },
        { label: "Inquire on Quant Tooling", href: "/contact?track=quant-fintech" },
      ],
    };
  }

  if (q.includes("blaire") || q.includes("aify") || q.includes("ecommerce") || q.includes("e-commerce") || q.includes("store")) {
    const p = PROJECTS.find((item) => item.slug === "production-ecommerce-builds")!;
    return {
      mode: "grounded-index",
      answer: `Akaolisa ships fast, mobile-first e-commerce storefronts and brand ecosystems, including live builds at blaireaesthetics.shop and aifycycle.vercel.app, wired with Cloudflare DNS routing, automated checkout flows, and scalable cloud database backends.`,
      links: [
        { label: "Inspect E-Commerce Builds", href: `/work/${p.slug}` },
      ],
    };
  }

  // 2. DevOps & Cloud Infrastructure
  if (
    q.includes("devops") ||
    q.includes("docker") ||
    q.includes("coolify") ||
    q.includes("vps") ||
    q.includes("linux") ||
    q.includes("ci/cd") ||
    q.includes("cicd") ||
    q.includes("github actions") ||
    q.includes("cloudflare") ||
    q.includes("worker") ||
    q.includes("cloud run") ||
    q.includes("infrastructure") ||
    q.includes("sre") ||
    q.includes("deploy") ||
    q.includes("nginx")
  ) {
    return {
      mode: "grounded-index",
      answer: `Akaolisa is a hands-on DevOps and cloud infrastructure engineer shipping zero-key Cloudflare Workers (Hono, KV, D1 — powering SolVelt), containerized Docker services, self-hosted Ubuntu Linux VPS and Coolify clusters, Google Cloud Run deployments, zero-egress Atlassian Forge runtimes (LabVigil), automated GitHub Actions CI/CD release gates, Cloudflare DNS/WAF and SSL/TLS edge hardening, and dual-RPC failover (OrbitFlare & Helius on ProbOption).`,
      links: [
        { label: "Start a DevOps Project", href: "/contact?track=devops-cloud" },
        { label: "Inspect SolVelt Proxy", href: "/work/solvelt" },
        { label: "Browse Shipped Systems", href: "/work" },
      ],
    };
  }

  // 3. AI & LLM Stack
  if (q.includes("ai") || q.includes("llm") || q.includes("agent") || q.includes("gemini") || q.includes("mcp") || q.includes("rag") || q.includes("rlhf") || q.includes("outlier")) {
    return {
      mode: "grounded-index",
      answer: `Akaolisa's AI stack covers multi-agent orchestration, Google Gemini API (3.8 Flash / 4 Argon), Gemma 2/4, Qwen, RAG with Supabase pgvector, Model Context Protocol (MCP) and Atlassian Rovo agents (12 MCP tools + 2 skills inside LabVigil), local LLM runtimes (Ollama, LM Studio), and QLoRA/Unsloth fine-tuning. Beyond shipping LabVigil, G-Gravitator, Fortress Fleet AI, and Koridor Engine OS, he benchmarks frontier LLM code, quantitative math, and clinical reasoning for Outlier.ai and OneForma (2026-Present).`,
      links: [
        { label: "Inspect LabVigil", href: "/work/labvigil" },
        { label: "Inspect Fortress Fleet AI", href: "/work/fortress-fleet-ai" },
        { label: "Experience & RLHF Track", href: "/experience" },
      ],
    };
  }

  // 4. Biomedical / Clinical / Education
  if (
    q.includes("bio") ||
    q.includes("medic") ||
    q.includes("lab") ||
    q.includes("clinical") ||
    q.includes("health") ||
    q.includes("fmc") ||
    q.includes("degree") ||
    q.includes("education") ||
    q.includes("thesis") ||
    q.includes("b.mls") ||
    q.includes("trainee")
  ) {
    return {
      mode: "grounded-index",
      answer: `Akaolisa holds a B.MLS (Clinical Chemistry Specialization) from Nnamdi Azikiwe University, Awka (2024 thesis on Plasma/Serum ATP & AMP levels; Gaucher's Disease seminar). At Federal Medical Centre (FMC) Umuahia (Feb 2026-Present), he serves as Medical Lab Scientist Intern & Lead Intern Coordinator, directing bench schedules and onboarding for 100+ MLS interns and supervising 150+ university students (250+ trainees total) alongside IQC/EQA calibration. He translated that bench expertise directly into LabVigil, a Zero-PHI clinical laboratory QMS built on Atlassian Forge.`,
      links: [
        { label: "Inspect LabVigil Dossier", href: "/work/labvigil" },
        { label: "Explore Clinical & Lab Experience", href: "/experience" },
        { label: "HealthTech Inquiry", href: "/contact?track=healthtech-biomedical" },
      ],
    };
  }

  // 5. Studio / OXAKALABS
  if (q.includes("oxaka") || q.includes("studio") || q.includes("agency") || q.includes("founder")) {
    return {
      mode: "grounded-index",
      answer: `OXAKALABS (${PROFILE.studio.primaryDisplay} · ${PROFILE.studio.mirrorDisplay}) is Akaolisa's independent product engineering studio (2022-Present), now also operating within the G-Gravitator software and AI creativity lab (ggravitator.xyz). He leads end-to-end architecture, DevOps & cloud deployment, Solana/Android builds, clinical QMS engineering, UI/UX systems, and PostgreSQL modeling across SaaS, AI automation, FinTech, and retail clients.`,
      links: [
        { label: "Inspect G-Gravitator", href: "/work/g-gravitator" },
        { label: "Browse Shipped Systems", href: "/work" },
        { label: "Start a Project", href: "/contact" },
      ],
    };
  }

  // 6. Hackathons / Languages
  if (q.includes("hackathon") || q.includes("meta") || q.includes("devpost") || q.includes("dora") || q.includes("cerebral") || q.includes("solana")) {
    return {
      mode: "grounded-index",
      answer: `In 2026, Akaolisa shipped across Atlassian Codegeist 2026 (LabVigil), Solana Mobile Track 5 & CoinGecko Hackathon (SolVelt v1.0.0 Android APK), Solana Foundation Perps & Prediction Markets Hackathon (ProbOption V3.1), Google Cloud & Devpost All Things Agentic Hackathon (Fortress Fleet AI), Google Stitch Loop Early Access (Stitch Retail Operations OS), Meta VR Start Developer Competition, Devpost Build With AI & Agentic Cinema, and Cerebral Valley & DoraHacks.`,
      links: [
        { label: "View Hackathons & Credentials", href: "/experience" },
        { label: "Inspect LabVigil", href: "/work/labvigil" },
        { label: "Inspect ProbOption V3.1", href: "/work/proboption" },
      ],
    };
  }

  if (q.includes("language") || q.includes("sign") || q.includes("asl") || q.includes("igbo")) {
    return {
      mode: "grounded-index",
      answer: `Akaolisa speaks English (Native/Bilingual), Igbo (Native), and conversational Sign Language: American Sign Language (ASL) and Nigerian Sign Language (NSL).`,
      links: [{ label: "View Full Background", href: "/experience" }],
    };
  }

  // 7. Availability, Contact, Hiring, Rates, Stack
  if (
    q.includes("avail") ||
    q.includes("hire") ||
    q.includes("contact") ||
    q.includes("email") ||
    q.includes("whatsapp") ||
    q.includes("remote") ||
    q.includes("timezone") ||
    q.includes("utc") ||
    q.includes("freelance") ||
    q.includes("resume") ||
    q.includes("cv")
  ) {
    return {
      mode: "grounded-index",
      answer: `Akaolisa is available for remote freelance contracts, founding/principal engineering collaborations, DevOps cloud architecture, and technical advisory worldwide from UTC+1 (West Africa Time). Reach him via the Contact form, email (${PROFILE.email}), or primary WhatsApp (${PROFILE.whatsappDisplay}), or download his full resume PDF directly from the header.`,
      links: [
        { label: "Open Contact & Inquiry Form", href: "/contact" },
        { label: "View Experience & Resume", href: "/experience" },
      ],
    };
  }

  if (q.includes("stack") || q.includes("next") || q.includes("supabase") || q.includes("tech") || q.includes("kotlin") || q.includes("rust")) {
    return {
      mode: "grounded-index",
      answer: `Core full-stack, mobile, Web3 & DevOps tooling: Next.js (App Router), React, TypeScript, Node.js, Kotlin/Jetpack Compose & Glance, Rust/Anchor (Solana), Atlassian Forge (TiDB SQL & Rovo/MCP), Supabase (PostgreSQL, RLS, Auth), Cloudflare Workers/KV/D1, Docker, Coolify, Ubuntu Linux VPS, Google Cloud Run, GitHub Actions CI/CD, and Python/R quantitative engines.`,
      links: [
        { label: `Inspect All ${PROJECTS.length} Shipped Systems`, href: "/work" },
        { label: "Start a DevOps Project", href: "/contact?track=devops-cloud" },
      ],
    };
  }

  // Default executive overview
  return {
    mode: "grounded-index",
    answer: `${PROFILE.displayName} is the Founder & Principal Engineer at OXAKALABS and G-Gravitator (ggravitator.xyz), shipping ten production systems spanning clinical lab QMS (LabVigil on Atlassian Forge), bounded Solana derivatives (ProbOption V3.1), native Kotlin Solana Mobile apps (SolVelt), Full-Stack Next.js SaaS, hardened DevOps & Cloudflare edge infrastructure, autonomous multi-agent AI platforms, and Quantitative Forex/Crypto/HFT suites.`,
    links: [
      { label: "Explore Selected Work", href: "/work" },
      { label: "Experience & Clinical Lab", href: "/experience" },
      { label: "Start a Project Inquiry", href: "/contact" },
    ],
  };
}
