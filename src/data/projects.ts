import type { TrackId } from "./profile";

export type SchematicType =
  | "labvigil"
  | "proboption"
  | "solvelt"
  | "g-gravitator"
  | "koridor"
  | "fortress"
  | "crypto-wealth"
  | "stitch-retail"
  | "quant-hft"
  | "ecommerce";

export interface ProjectLink {
  label: string;
  href: string;
}

export interface ProjectScreenshot {
  src: string;
  alt: string;
  title: string;
  caption: string;
  aspect?: "landscape" | "portrait";
  frame?: "phone" | "card";
  width: number;
  height: number;
}

export interface ProjectVideoChapter {
  time: string;
  seconds: number;
  label: string;
}

export interface ProjectVideo {
  id: string;
  youtubeId: string;
  title: string;
  label: string;
  duration?: string;
  description: string;
  aspect: "landscape" | "portrait";
  posterSrc: string;
  posterWidth: number;
  posterHeight: number;
  chapters?: ProjectVideoChapter[];
  highlights?: Array<{ title: string; detail: string }>;
}

export interface ProjectDossier {
  slug: string;
  indexCode: string;
  title: string;
  subtitle: string;
  clientDomain: string;
  statusBadge: string;
  isNda?: boolean;
  year: string;
  tracks: TrackId[];
  primaryTrack: TrackId;
  featured: boolean;
  summary: string;
  challenge: string;
  architectureDecisions: string[];
  executionHighlights: string[];
  businessImpact: string[];
  stack: string[];
  schematicType: SchematicType;
  /** Optional public URLs: populate anytime in this single data file. */
  links: ProjectLink[];
  /** Optional real product screenshots rendered with click-to-zoom lightbox. */
  screenshots?: ProjectScreenshot[];
  /** Optional privacy-enhanced click-to-play YouTube demo facades. */
  videos?: ProjectVideo[];
  /** Optional regulatory, compliance, or beta risk disclosure. */
  disclosure?: string;
}

export const PROJECTS: ProjectDossier[] = [
  {
    slug: "labvigil",
    indexCode: "SYS-08",
    title: "LabVigil",
    subtitle:
      "Clinical Laboratory Quality Intelligence, Westgard Multi-Rules & Closed-Loop CAPA Platform",
    clientDomain: "Atlassian Forge · Codegeist 2026",
    statusBadge: "Atlassian Forge",
    year: "2026",
    tracks: ["healthtech-biomedical", "ai-agents", "full-stack-saas"],
    primaryTrack: "healthtech-biomedical",
    featured: true,
    summary:
      "Architected and built LabVigil for Atlassian Codegeist 2026 — a clinical diagnostic laboratory QMS and closed-loop CAPA governance platform running natively on Atlassian Forge (zero external egress, zero external CDNs, Zero-PHI) with 51 Forge SQL (TiDB) tables, 106 resolvers, a pure TypeScript clinical engine (>95% coverage), 14 Westgard multi-rules, CLSI EP26 drift tracking, 5-point Jira release gates, and Rovo AI / MCP tooling.",
    challenge:
      "Hospital diagnostic benches still rely on fragmented paper binders, spreadsheet Levey-Jennings logs, and informal WhatsApp escalations when Internal Quality Control (IQC) drifts — creating blind spots around reagent lot shifts, expired open vials, failed calibrations, and undocumented patient lookbacks prior to accreditation audits.",
    architectureDecisions: [
      "Decoupled a pure TypeScript clinical engine (src/engine/ — zero @forge/*, React, DOM, or DB imports, 95%+ line coverage) from Atlassian Forge runtime services so Westgard, Six Sigma, EP26, RCV, and RBAC math remains portable and deterministically testable.",
      "Engineered an additive 51-table TiDB-compliant Forge SQL schema with mandatory ScopedRepo(labId, actor) tenant isolation, 9 preset roles × 23 granular capabilities, salted scrypt PIN/password authentication (5-attempt / 15-min lockout), and single-use 72-hour invite links.",
      "Enforced strict Runs on Atlassian zero-egress compliance and Zero-PHI validation (HIPAA 18 Safe Harbor blocker + untrustedDataOnly Rovo response wrappers) across every mutation, Confluence Evidence Pack, and CSV batch import.",
      "Wired a deterministic 5-point Jira workflow validator release gate (root cause, corrective action, repeat QC effectiveness, lookback review, supervisory sign-off) alongside a canonical sorted-key SHA-256 hash-chained audit ledger and 7 idempotent scheduled Forge triggers.",
    ],
    executionHighlights: [
      "14 canonical Westgard multi-rules (dual-stream 4-1s/10x, optional 7T trend), Retry-to-Lock enforcement with 7 corrective action codes, non-self voiding, and memoized inline SVG charts (Levey-Jennings, Youden, Sigma Matrix, EP26 Drift, Root-Cause Pareto).",
      "Pure 17-signal weighted 'Why Did It Fail?' Root-Cause Investigator triangulating recent reagent lot switches, open-vial control deterioration, and failed calibrations across Selectra ProM and AutoBio AutoLumo A2000 panels.",
      "Atlassian Rovo QA Director agent backed by 2 in-app skills (qc-capa-triage, clia-pt-audit) and 12 MCP / Rovo actions (10 read-only SQL diagnostics + 2 guarded write actions) plus Confluence Cloud v2 XHTML Evidence Packs and Teamwork Graph ownership.",
      "Dual deterministic cohorts including PrecisionPath Diagnostics (15 staff across 8 roles, 60 days of seeded QC history with 3 planted diagnostic stories), Weekly Director Reviews with SHA-256 attestation lock, 12 CSV/JSON reports, and client-side PKZIP Inspection Pack export.",
    ],
    businessImpact: [
      "Delivered a complete 12-module, role-adaptive clinical QMS running inside Jira Cloud without exposing patient identifiers or external SaaS dependencies.",
      "Verified 36 automated Vitest test suites (293+ executed cases at M9) spanning 14 Westgard vectors, RBAC isolation, 12-step Golden Path CAPA flows, and static zero-egress manifest checks with zero Forge lint errors.",
      "Translated frontline Medical Laboratory Scientist (B.MLS) bench workflows directly into production software enforcing ISO 15189-style recordkeeping and CLIA 2025 (CMS-3355-F) readiness.",
    ],
    stack: [
      "Atlassian Forge",
      "TypeScript",
      "React 18 / Vite",
      "Forge SQL (TiDB)",
      "Jira Cloud & Confluence v2",
      "Atlassian Rovo & MCP",
      "Westgard Multi-Rules",
      "CLSI EP26 / CLIA 2025",
      "SHA-256 Audit Ledger",
      "Vitest",
    ],
    schematicType: "labvigil",
    links: [
      { label: "GitHub Repo", href: "https://github.com/Aka4real/LabVigil-" },
      { label: "Demo Video", href: "https://youtu.be/rmRkN6WnP14" },
    ],
    screenshots: [
      {
        src: "/images/projects/labvigil/today-bench-qc.webp",
        alt: "LabVigil Today's Bench QC screen showing 6 assays requiring review across PrecisionPath Diagnostics",
        title: "Today's Bench QC & Assay Clearance Board",
        caption:
          "Morning bench overview signed in as Laboratory Director Dr. Amaka Okafor inside the 60-day PrecisionPath Diagnostics dataset, surfacing assays on hold, pending tasks, and calibration posture.",
        aspect: "landscape",
        width: 1440,
        height: 900,
      },
      {
        src: "/images/projects/labvigil/charts-analytics.webp",
        alt: "LabVigil Charts & Analytics view with 11 monitored assays, Six Sigma rating, Levey-Jennings chart, and Assay on Hold lock panel",
        title: "Levey-Jennings Control Chart & Anti-Repeat Lock",
        caption:
          "Live ALB control view showing 4.20σ CLIA 2025 status, 100 plotted QC points, lot filtering, and the hard-locked corrective intervention workflow (42 CFR 493.1256(d)).",
        aspect: "landscape",
        width: 1440,
        height: 900,
      },
      {
        src: "/images/projects/labvigil/investigations-root-cause.webp",
        alt: "LabVigil Investigations & CAPA screen displaying ticket TKT-0001 and the 17-signal Why Did It Fail root-cause investigator ranking Reagent High",
        title: "Unified Tickets & 17-Signal Root-Cause Investigator",
        caption:
          "Escalated ALT systematic +1.5 SD shift ticket (TKT-0001) pairing deterministic evidence triangulation (#1 Reagent lot LOT-LFT-SHIFT-26 ranked High at 7 pt) with first-check guidance.",
        aspect: "landscape",
        width: 1440,
        height: 900,
      },
      {
        src: "/images/projects/labvigil/director-dashboard.webp",
        alt: "LabVigil Director Management Dashboard showing 91.4% first-attempt pass rate, 8.6% QC failure rate, 91% calibration compliance, and at-risk assays",
        title: "Director Management Dashboard & KPI Rollup",
        caption:
          "Executive quality snapshot aggregating 60-day first-attempt pass rate (91.4%), QC failure rate (8.6%), calibration compliance (91%), open investigations, and OUT_OF_CONTROL assays.",
        aspect: "landscape",
        width: 1440,
        height: 900,
      },
      {
        src: "/images/projects/labvigil/calibrations-queue.webp",
        alt: "LabVigil Calibrations queue listing failed CHOL two-point calibration at r2 0.965 alongside valid calibrations",
        title: "Calibration History & Failed-Curve Detection",
        caption:
          "Two-point calibration tracking flagging CHOL's failed curve (factor 1.18, r² 0.965) and automatically queuing post-calibration recovery QC with Zero-PHI guardrails.",
        aspect: "landscape",
        width: 1440,
        height: 900,
      },
    ],
    videos: [
      {
        id: "labvigil-codegeist-demo",
        youtubeId: "rmRkN6WnP14",
        title:
          "LabVigil — Clinical Lab QMS & Closed-Loop CAPA on Atlassian Forge (Codegeist 2026)",
        label: "Full Walkthrough",
        duration: "3:58",
        description:
          "End-to-end walkthrough covering Runs on Atlassian zero-egress architecture, self-service lab onboarding, 9-role server-enforced RBAC, daily bench QC telemetry, 5-point CAPA gate, SHA-256 audit ledger, and Rovo QA Director.",
        aspect: "landscape",
        posterSrc: "/images/projects/labvigil/video-poster.webp",
        posterWidth: 1280,
        posterHeight: 720,
        chapters: [
          { time: "00:00", seconds: 0, label: "The Clinical Quality Challenge" },
          { time: "00:29", seconds: 29, label: "Runs on Atlassian & Zero-PHI Architecture" },
          { time: "01:01", seconds: 61, label: "Self-Service Lab Onboarding From Scratch" },
          { time: "01:29", seconds: 89, label: "Staff Join Codes, Approvals & Role Assignment" },
          { time: "01:56", seconds: 116, label: "Nine Preset Roles & Server-Enforced RBAC" },
          { time: "02:35", seconds: 155, label: "Daily Bench QC, Immutable Telemetry & Analytics" },
          { time: "03:07", seconds: 187, label: "Stock Watch, 5-Point CAPA Gate & SHA-256 Audit" },
          { time: "03:34", seconds: 214, label: "Atlassian Rovo QA Director & Closing" },
        ],
      },
    ],
    disclosure:
      "Designed to support ISO 15189-style record keeping and CLIA 2025 readiness. Enforces Zero-PHI validation (HIPAA 18 Safe Harbor blocker) and Runs on Atlassian zero external egress; does not claim formal regulatory certification.",
  },
  {
    slug: "proboption",
    indexCode: "SYS-09",
    title: "ProbOption V3.1",
    subtitle:
      "Solana Prediction-Market Options, Resolution-Aware Event Perps & Market Rooms",
    clientDomain: "Solana Derivatives · Spark $PREDICT",
    statusBadge: "Live on Devnet",
    year: "2026",
    tracks: ["quant-fintech", "full-stack-saas", "devops-cloud"],
    primaryTrack: "quant-fintech",
    featured: true,
    summary:
      "Built ProbOption V3.1 for the Dec 1–8, 2026 Solana Foundation Perps & Prediction Markets Hackathon — a unified Options (9-instruction zero-copy prob_option), Resolution-Aware Event Perpetuals (10-instruction prob_perps), and Market Rooms platform built natively on Spark's $PREDICT pm-AMM with closed-form Bivariate Normal (BVN) pricing, oracle-free physical settlement, and zero-trust SIWS leaderboards.",
    challenge:
      "Standard Black-Scholes options assign impossible prices above $1.00 on binary events, and naive prediction-market perpetuals suffer from terminal-jump bad debt and funding divergence near 0¢ or 100¢. Traders needed bounded-outcome downside protection and leveraged conviction without margin liquidations or ADL socialized losses.",
    architectureDecisions: [
      "Engineered two zero-copy Anchor 1.2.2 Solana programs (0 compiler/stack warnings): prob_option (9 instructions, 4,600 B OptionSeries) for American-style oracle-free physical settlement and prob_perps (10 instructions, 344 B PerpMarket) enforcing path-independent 1:1 USDC vault reserves.",
      "Implemented closed-form Bivariate Normal (BVN) pricing matching $PREDICT's latent Gaussian score process (max_abs_err = 1.197e-13 vs. SciPy across a 500-point grid; Put-Call parity < 2.22e-16) and Resolution-Aware Dynamic Leverage Compression L_max(P, τ) converging to 1.0× at the 2-hour cutoff.",
      "Isolated signing privileges across three backend services: keyless public api-indexer (:8787), allowlisted keeper-worker (:8788) co-signing Early Take-Profit buybacks and Perp delta hedges, and devnet-shock (:8789) hard-blocked on Mainnet.",
      "Built Market Rooms (/rooms) with gasless Ed25519 Sign-In With Solana (SIWS), Supabase Postgres RLS, RPC-parsed balance-delta trade verification (zero client-trusted P&L), FIFO Realized P&L leaderboards, dynamic 1200×630 OG cards, and Telegram deep-link entry.",
    ],
    executionHighlights: [
      "Live Next.js 16 App Router app (project-prob-option.vercel.app) streaming 21 verified on-chain Solana Mainnet $PREDICT pools alongside 24 regulated Kalshi indicative contracts via multi-venue adapters.",
      "1-Click Protected Bet (Spot YES + Put floor), 1-Click Covered Call, and 4-mode unified Market Room ticket (Spot | + Floor | Options | Perps) executing via atomic v0 transactions with OrbitFlare → Helius dual-RPC failover.",
      "Solvent partial-fill accounting verified across 13,887 fuzzed Options ops (1,000 consecutive micro-exercises, 0 underflows) and 12,000 randomized Event Perp ops (48 violent price bounces, 0 underflows, 0 ADL).",
      "Dedicated /proof solvency page surfacing 1:1 Call/Put collateral reserves, perpetual LP pool coverage, resolution authority pubkeys, and strictly segmented Mainnet vs. Devnet scorecards.",
    ],
    businessImpact: [
      "Shipped full smart contracts, closed-form math package, SDK, key-isolated off-chain services, Postgres Market Rooms layer, and live Vercel deployment within the 8-day Dec 1–8, 2026 hackathon window.",
      "Passed 13/13 BVN & Perps math specs, 10/10 Anchor localnet security specs, 8/8 SDK specs, 6/6 services specs, and 8/8 MarketRooms auth/verifier specs with full un-squashed commit history.",
      "Maintains strict $25.00 USDC Mainnet Beta per-transaction cap while keeping Devnet sandbox and shock activity isolated from live traction and leaderboards.",
    ],
    stack: [
      "Solana / Anchor 1.2.2",
      "Rust (Zero-Copy)",
      "Next.js 16",
      "TypeScript",
      "BVN Pricing Math (SciPy Verified)",
      "Spark $PREDICT pm-AMM",
      "Supabase PostgreSQL RLS",
      "SIWS (Ed25519)",
      "Helius & OrbitFlare RPC",
      "Vercel",
    ],
    schematicType: "proboption",
    links: [
      { label: "Live App", href: "https://project-prob-option.vercel.app" },
      { label: "GitHub Repo", href: "https://github.com/Aka4real/ProjectProbOption" },
      {
        label: "Solscan Devnet",
        href: "https://solscan.io/account/8PyY684WKrUJnx4mztLt1a8PVvP23TyoCk9sbfrm65qQ?cluster=devnet",
      },
      { label: "Pitch Video", href: "https://youtu.be/WAE1kzCdONI" },
      { label: "Tech Walkthrough", href: "https://youtu.be/7gL_pqADBZQ" },
    ],
    screenshots: [
      {
        src: "/images/projects/proboption/landing.webp",
        alt: "ProbOption landing hero showing Trade the odds, Protect the downside with live prediction market bars and 100% vault reserve stats",
        title: "Landing Hero & Live Market Pulse",
        caption:
          "Charcoal, sand, and electric-blue entry experience summarizing live markets (24), 100% vault reserves, 5× max perp leverage, and the $25 Mainnet Beta cap.",
        aspect: "landscape",
        width: 1440,
        height: 900,
      },
      {
        src: "/images/projects/proboption/markets-mainnet.webp",
        alt: "ProbOption Mainnet markets explorer displaying 21 verified on-chain $PREDICT pools and 24 regulated Kalshi contracts with Gaussian curves",
        title: "Live Markets Explorer (Mainnet + Kalshi)",
        caption:
          "Crawled on Solana Mainnet showing 21 verified on-chain $PREDICT pools paired with 24 indicative Kalshi contracts, latent Gaussian curve previews, and category filters.",
        aspect: "landscape",
        width: 1440,
        height: 900,
      },
      {
        src: "/images/projects/proboption/room-crypto-majors.webp",
        alt: "ProbOption Crypto Majors Desk Market Room showing live discussion, resolution terms, and 4-mode unified Spot/Floor/Options/Perps ticket",
        title: "Crypto Majors Desk & 4-Mode Room Ticket",
        caption:
          "Live Mainnet Beta conviction room with transparent 2.0% pm-AMM fee breakdown, Pyth/authority resolution terms, and instant switching across Spot, + Floor, Options, and Perps.",
        aspect: "landscape",
        width: 1440,
        height: 900,
      },
      {
        src: "/images/projects/proboption/earn-pools.webp",
        alt: "ProbOption Earn & Liquidity Pools page showing 100% backed Covered Calls and Cash-Secured Puts underwriter interface",
        title: "Underwriter Vaults: Covered Calls & Puts",
        caption:
          "Zero-margin-call underwriting workbench where makers lock physical YES shares or USDC upfront to earn immediate option premiums or supply perp LP vaults.",
        aspect: "landscape",
        width: 1440,
        height: 900,
      },
      {
        src: "/images/projects/proboption/solvency-proof.webp",
        alt: "ProbOption Reserves & Security proof page detailing 1:1 Call/Put option reserves and perpetual pool coverage",
        title: "1:1 Solvency Proof & Reserves Console",
        caption:
          "Public audit surface verifying Call/Put collateral locked vs. required, perpetual pool worst-case coverage, and direct Solscan contract links.",
        aspect: "landscape",
        width: 1440,
        height: 900,
      },
    ],
    videos: [
      {
        id: "proboption-pitch",
        youtubeId: "WAE1kzCdONI",
        title: "ProbOption Pitch Video — Bounded Prediction-Market Derivatives",
        label: "Pitch Video",
        description:
          "High-level product pitch demonstrating why Black-Scholes breaks on prediction markets and how BVN options on Spark $PREDICT cap max loss with zero margin liquidations.",
        aspect: "landscape",
        posterSrc: "/images/projects/proboption/video-pitch-poster.webp",
        posterWidth: 1280,
        posterHeight: 720,
      },
      {
        id: "proboption-technical",
        youtubeId: "7gL_pqADBZQ",
        title: "ProbOption Technical Walkthrough — BVN Math, Zero-Copy Anchor & Perps",
        label: "Technical Walkthrough",
        duration: "2:46",
        description:
          "Deep technical walkthrough covering bvnCdf closed-form math (1.197e-13 SciPy error, 2.22e-16 Put-Call parity), zero-copy Anchor invariants, and key-isolated off-chain services.",
        aspect: "landscape",
        posterSrc: "/images/projects/proboption/video-tech-poster.webp",
        posterWidth: 1280,
        posterHeight: 720,
      },
    ],
    disclosure:
      "Open-source unaudited beta built during the Dec 1–8, 2026 Solana Foundation Perps & Prediction Markets Hackathon. Mainnet Beta configuration enforces a strict $25.00 USDC cap per transaction; underlying Spark $PREDICT pm-AMM markets resolve via market-creator/DAO authority surfaced transparently in every Market Room.",
  },
  {
    slug: "solvelt",
    indexCode: "SYS-10",
    title: "SolVelt",
    subtitle:
      "Native Kotlin Solana Mobile Super-App: Verified POS, RWA Token X-Ray & Glance Widget",
    clientDomain: "Solana Mobile Track 5 · Android + Worker",
    statusBadge: "Android Release APK",
    year: "2026",
    tracks: ["quant-fintech", "devops-cloud", "full-stack-saas"],
    primaryTrack: "quant-fintech",
    featured: true,
    summary:
      "Engineered SolVelt (com.solvelt.app v1.0.0, build 8) for Solana Mobile Track 5 — a 100% native Kotlin Jetpack Compose & Glance 1.2.0 Android super-app paired with a zero-key Cloudflare Worker proxy (Hono, Workers KV, D1). Combines TapSettle fiat-to-USDC merchant POS with balance-delta receipt verification, LensRug zero-false-positive RWA token forensics, and a Pulse portfolio home-screen widget.",
    challenge:
      "Mobile crypto POS prototypes frequently trust memo-only receipts without proving value arrived, while generic token scanners falsely flag regulated tokenized equities (NVDAx, AAPLx, TSLAx) as rugs because issuers retain Mint and Freeze Authorities for compliance. Embedding paid API keys inside an Android APK also leaks credentials instantly.",
    architectureDecisions: [
      "Isolated every CoinGecko, GeckoTerminal, Jupiter Swap V2, .skr domain, Seeker Genesis Token, and paid Solana RPC credential strictly inside the Cloudflare Worker proxy (solvelt-proxy.oxakalabs.workers.dev) using Hono, Workers KV caching, and D1 database persistence; the APK embeds zero API keys and zero WebViews.",
      "Enforced a strict TapSettle on-chain settlement state machine (CREATED → QUOTED → SIGNED → SUBMITTED → CONFIRMED → PAID) using Seeker Connect / MWA signTransactions (never signAndSendTransactions) and verifying meta.err === null plus exact post-minus-pre USDC balance deltas before marking receipts PAID.",
      "Built a 6-hour KV-cached Solana RWA issuer whitelist (57+ tokens mapped via CoinGecko /rwas/list) inside LensRug so regulated tokenized stocks receive VERIFIED_RWA badges with plain-English authority explainers instead of false DANGER flags.",
      "Verified Digital Asset Links (/.well-known/assetlinks.json) against both Debug and Release SHA-256 signing fingerprints, paired with isolated Devnet/Mainnet MWA auth caches and R8-hardened WebSocket keep rules (targetSdk 36, compileSdk 37).",
    ],
    executionHighlights: [
      "TapSettle Merchant & Buyer POS supporting NGN, USD, EUR, GBP, PHP, and MYR FX rates, Quick-Tap Menu catalog, Tip/Split math, conditional HCE NFC, ZXing Solana Pay QR, offline TTS Counter Soundbox, 1080×1350 PNG receipts, RFC-4180 CSV shift exports, and Jupiter V2 RWA Treasury Auto-Sweep.",
      "LensRug Token Forensic X-Ray with pure-Compose CameraX + ML Kit barcode/OCR scanning, animated 240° Risk Arc Gauge, Top-10 Holder bar, interactive 24H/7D Compose Canvas OHLCV chart with wash-trade anomaly markers, and 100 bps-capped Quick Buy.",
      "Pulse Hub & 4×2 Jetpack Glance 1.2.0 home-screen widget (15-minute WorkManager sync + DataStore state) displaying live USD portfolio balance, realized/unrealized PnL, .skr handle, Top Crypto/RWA movers, and deep-link launch into LensRug.",
      "Seeker OS Quick-Launch surfaces featuring 2 Android Quick Settings TileService tiles (SolVelt POS, SolVelt X-Ray) and 4 static launcher shortcuts; signed 69.9 MB R8 release APK shipped on GitHub Releases.",
    ],
    businessImpact: [
      "Eliminated unverified memo-only POS receipts and false-positive RWA rug warnings across Solana Mobile merchant and retail workflows.",
      "Live production Cloudflare Worker proxy verified healthy with 57 whitelisted Solana RWAs, D1 storage configured, and matching Android release Asset Links fingerprints.",
      "Backed by 20+ JVM unit test files (state machine, PDA, SPL transfer, forensic chart math, Soundbox, NDEF/HCE, deep links, CoinGecko attribution) plus Worker Vitest specs.",
    ],
    stack: [
      "Kotlin / Jetpack Compose",
      "Material 3 Expressive",
      "Jetpack Glance 1.2.0",
      "Solana Mobile (MWA / Seeker)",
      "CameraX & ML Kit OCR",
      "Cloudflare Workers (Hono)",
      "Cloudflare KV & D1",
      "Jupiter Swap V2",
      "CoinGecko & GeckoTerminal",
      "Solana Pay / HCE NFC",
    ],
    schematicType: "solvelt",
    links: [
      { label: "GitHub Repo", href: "https://github.com/Aka4real/solvelt" },
      {
        label: "Release APK v1.0.0",
        href: "https://github.com/Aka4real/solvelt/releases/download/v1.0.0/solvelt-v1.0.0-release.apk",
      },
      {
        label: "Worker /healthz",
        href: "https://solvelt-proxy.oxakalabs.workers.dev/healthz",
      },
      { label: "YouTube Short", href: "https://youtube.com/shorts/FxyKmPvGmqU" },
    ],
    screenshots: [
      {
        src: "/images/projects/solvelt/tapsettle-merchant-pos.webp",
        alt: "SolVelt TapSettle Merchant Collect POS screen set to ₦25,000 NGN with Soundbox ON, Tip/Split controls, and native numeric keypad",
        title: "TapSettle Merchant POS & Counter Soundbox",
        caption:
          "Local-fiat merchant collection terminal (₦25,000 NGN preset) featuring live CoinGecko FX sync, offline TTS Counter Soundbox toggle, Tip/Split/Note actions, and 48dp haptic keypad.",
        aspect: "portrait",
        frame: "phone",
        width: 461,
        height: 1024,
      },
      {
        src: "/images/projects/solvelt/tapsettle-quick-menu.webp",
        alt: "SolVelt TapSettle Quick-Tap Menu showing a 3-item cart totaling ₦43,000 NGN with itemized note preview",
        title: "Quick-Tap Menu & Multi-Item Cart",
        caption:
          "Persistent merchant item catalog combining Travel Flask, Gift Voucher, and Starter Pack into a single auto-noted ₦43,000 invoice ready for Solana Pay QR or NFC tap.",
        aspect: "portrait",
        frame: "phone",
        width: 461,
        height: 1024,
      },
      {
        src: "/images/projects/solvelt/tapsettle-checkout.webp",
        alt: "SolVelt native Android TapSettle buyer checkout screen showing SOL and USDC selection, CoinGecko attribution, and Sign & Pay button",
        title: "TapSettle Buyer Checkout (Devnet)",
        caption:
          "Real-device capture of the native Jetpack Compose checkout showing liquid token selection with X-Ray shortcuts, live CoinGecko FX attribution, guaranteed minimum output, and post-minus-pre receipt verification.",
        aspect: "portrait",
        frame: "phone",
        width: 648,
        height: 1440,
      },
      {
        src: "/images/projects/solvelt/verified-receipt-card.webp",
        alt: "SolVelt Verified Paid On-Chain PNG receipt card for OXAKALABS showing +0.006552065 SOL, confirmed slot 533493292, and scannable audit QR code",
        title: "Verified On-Chain Receipt Card (PNG Export)",
        caption:
          "Shareable 4:5 FileProvider receipt export confirming post-minus-pre balance delta (+0.006552065 SOL, slot 533493292, invoice SV-1B210B) with a scannable on-chain audit QR code.",
        aspect: "portrait",
        frame: "card",
        width: 720,
        height: 900,
      },
      {
        src: "/images/projects/solvelt/pulse-hub.webp",
        alt: "SolVelt Pulse Portfolio Hub showing Mainnet PnL cards, Seeker Genesis Token status, Top RWA mover MSTR (+2.99%), and live NVDA tokenized stock",
        title: "Pulse Portfolio Hub & Solana RWAs",
        caption:
          "Native Jetpack Compose portfolio hub displaying wallet handle, read-only Seeker Genesis Token status, realized/unrealized PnL, Top RWA mover (MSTR +2.99%), and live NVDA tokenized stock listing.",
        aspect: "portrait",
        frame: "phone",
        width: 461,
        height: 1024,
      },
      {
        src: "/images/projects/solvelt/pulse-glance-widget.webp",
        alt: "SolVelt 4x2 Jetpack Glance Android home-screen widget displaying wallet handle, PnL, and live MSTR RWA mover (+2.99%) with CoinGecko attribution",
        title: "Pulse 4×2 Jetpack Glance Widget",
        caption:
          "Clean native Android home-screen widget synced via WorkManager + DataStore showing wallet handle, PnL readout, live MSTR RWA mover (+2.99%), and CoinGecko attribution.",
        aspect: "portrait",
        frame: "phone",
        width: 461,
        height: 1024,
      },
    ],
    videos: [
      {
        id: "solvelt-short",
        youtubeId: "FxyKmPvGmqU",
        title: "SolVelt Mobile Demo Short — TapSettle POS & Pulse Glance Widget",
        label: "Mobile Demo Short",
        description:
          "On-device Android demo capturing SolVelt's custom adaptive icon launch, TapSettle fiat-to-USDC buyer checkout with MWA signing, and the live 4×2 Jetpack Glance home-screen portfolio widget.",
        aspect: "portrait",
        posterSrc: "/images/projects/solvelt/video-short-poster.webp",
        posterWidth: 540,
        posterHeight: 1200,
        highlights: [
          {
            title: "TapSettle Verified POS",
            detail:
              "Local fiat keypad & Quick-Tap menu, QR/NFC invoicing, offline TTS Counter Soundbox, and exact USDC balance-delta verification.",
          },
          {
            title: "LensRug RWA Token X-Ray",
            detail:
              "CameraX + ML Kit scanner, 6-hour KV-cached 57-token RWA whitelist preventing false rug flags, and native Compose OHLCV charting.",
          },
          {
            title: "Pulse & Glance 1.2.0 Widget",
            detail:
              "4×2 Android home-screen widget tracking USD balance, realized/unrealized PnL, and top crypto/RWA movers with CoinGecko attribution.",
          },
          {
            title: "Zero-Key Cloudflare Worker",
            detail:
              "Hono + KV + D1 edge proxy holding all upstream keys and serving verified Android Digital Asset Links (/.well-known/assetlinks.json).",
          },
        ],
      },
    ],
    disclosure:
      "100% native Kotlin Jetpack Compose & Glance Android app with zero API keys embedded in the APK; all CoinGecko, GeckoTerminal, Jupiter V2, .skr, and paid Solana RPC calls route through the Cloudflare Worker proxy with required CoinGecko/GeckoTerminal attribution.",
  },
  {
    slug: "g-gravitator",
    indexCode: "SYS-01",
    title: "G-Gravitator",
    subtitle:
      "Four-Unit Software & AI Creativity Lab, Orbital Wire Radar & Product Drops Platform",
    clientDomain: "ggravitator.xyz · OXAKALABS Lab",
    statusBadge: "Live Platform",
    year: "2026",
    tracks: ["full-stack-saas", "devops-cloud", "ai-agents"],
    primaryTrack: "full-stack-saas",
    featured: true,
    summary:
      "Architected and shipped G-Gravitator (ggravitator.xyz), a flagship software and AI creativity lab uniting four interlocking engines (B2B Systems foundry, Labs commercial drops G-01 through G-04, OXAKALABS 48-hour Skunkworks with a Live Hackathon Radar, and Orbit technical cohorts) paired with The Orbital Wire real-time Gemini 2.5 Flash AI signal pipeline.",
    challenge:
      "Consultancies stall when client delivery starves internal products, product studios run dry waiting on a single hit, and hackathon prototypes rot after Sunday night. G-Gravitator required a unified digital headquarters and live intelligence platform connecting commercial B2B contracts, 48-hour R&D sprints, numbered product graduations, and real-time AI frontier signals into one operating flywheel.",
    architectureDecisions: [
      "Engineered a closed-loop four-unit platform architecture linking Systems (/systems B2B foundry with USD/NGN pricing bands), Labs (/labs commercial drops G-01..G-04), OXAKALABS Skunkworks & Live Hackathon Radar (/skunkworks, /hackathons), and Orbit (/orbit 6-week builder residency).",
      "Built The Orbital Wire dual-track intelligence center (/journal) combining original engineering dispatches (with dark/light reader mode and rich social preview sharing) with an automated multi-provider signal extraction pipeline powered by Gemini 2.5 Flash constrained structured schema decoding (<200ms TTFT).",
      "Designed a fault-tolerant cross-source ingestion and deduplication pipeline monitoring Devpost, DoraHacks, Lablab.ai, MLH, Luma, arXiv cs.AI, Hacker News, and X signals with impact scoring and concise builder takes.",
      "Crafted a high-mass kinetic interface featuring instant Command-K search, critically damped Framer Motion spring physics, strict TypeScript/Zod contracts, and standalone Next.js App Router deployment.",
    ],
    executionHighlights: [
      "Four-division interactive flywheel mapping B2B Systems (Gravity Audits, Velocity MVPs, Lab Retainers), Labs drops (Gravity Deck, OpsPilot, Kinetic Studio, OrbitBench), OXAKALABS Skunkworks (25-point Graduation Scorecard), and Orbit Cycle 01.",
      "Live Hackathon Radar tracking 13+ active global AI events with countdown telemetry, bounty pools, and OXA squad status tags.",
      "Dual-track Journal & Orbital Wire shipping 12 original architectural dispatches alongside impact-scored frontier AI signals (models, MCP agents, arXiv papers, devtools).",
      "End-to-end interactive engagement scoping, cohort application flows, and weekly Orbital Brief digest subscription wired cleanly into the platform.",
    ],
    businessImpact: [
      "Established G-Gravitator Labs Ltd as the commercial masterbrand operating OXAKALABS, converting non-dilutive B2B foundry engagements into proprietary software drops.",
      "Graduated weekend Skunkworks builds, including DEMOPILOT (23/25 Graduation Score into G-01 Gravity Deck) and multi-agent hackathon tooling (into G-04 OrbitBench), into structured commercial roadmaps.",
      "Created a high-authority technical publishing and live intelligence hub attracting enterprise B2B clients and Orbit Cycle 01 engineering fellows.",
    ],
    stack: [
      "Next.js App Router",
      "TypeScript",
      "Tailwind CSS",
      "Framer Motion",
      "Google Gemini 2.5 Flash",
      "@google/genai",
      "Zod",
      "Supabase PostgreSQL",
      "Multi-Provider Signal Pipeline",
      "Vercel",
    ],
    schematicType: "g-gravitator",
    links: [
      { label: "ggravitator.xyz", href: "https://ggravitator.xyz" },
      { label: "Systems Foundry", href: "https://www.ggravitator.xyz/systems" },
      { label: "Journal & Orbital Wire", href: "https://www.ggravitator.xyz/journal" },
    ],
  },
  {
    slug: "koridor-engine-os",
    indexCode: "SYS-02",
    title: "Koridor Engine OS",
    subtitle: "Industrial Digital Freight Network & Haulage Operating System",
    clientDomain: "Logistics & Haulage SaaS",
    statusBadge: "Production SaaS",
    year: "2025-2026",
    tracks: ["full-stack-saas", "devops-cloud", "ai-agents"],
    primaryTrack: "full-stack-saas",
    featured: true,
    summary:
      "Architected an industrial digital freight network and haulage OS using Next.js App Router, TypeScript, Tailwind CSS, Framer Motion, Mapbox GL JS, Supabase, and Gemini AI for real-time fleet telemetry, automated load matching, and route dispatch.",
    challenge:
      "Fragmented haulage operators relied on manual WhatsApp coordination and disconnected spreadsheets to match cargo loads with available fleet capacity, creating blind spots across live route transit and dispatch turnaround.",
    architectureDecisions: [
      "Unified Next.js App Router application layer with strict TypeScript contracts between dispatch consoles, carrier states, and route geometry.",
      "Mapbox GL JS geospatial rendering paired with live fleet telemetry coordinates stored and gated via Supabase PostgreSQL and Row-Level Security.",
      "Integrated Google Gemini AI decision pipeline to score carrier availability, route efficiency, and automated cargo load matching.",
      "High-contrast operational motion states in Framer Motion calibrated for rapid dispatcher scanning under live routing updates.",
    ],
    executionHighlights: [
      "Real-time fleet telemetry ingestion and geospatial route state visualization on Mapbox GL JS.",
      "Automated load-to-vehicle matching powered by structured Gemini AI prompts and relational availability filters.",
      "Role-segmented Supabase RLS policies separating dispatch administrators, fleet operators, and shippers.",
      "Responsive dispatch workflows engineered for both control-room monitors and field tablets.",
    ],
    businessImpact: [
      "Replaced manual phone/spreadsheet dispatch coordination with a single auditable haulage operating system.",
      "Compressed load-matching turnaround via AI-assisted routing recommendations and live telemetry visibility.",
      "Established a repeatable SaaS architecture capable of onboarding multi-operator freight corridors.",
    ],
    stack: [
      "Next.js App Router",
      "TypeScript",
      "Tailwind CSS",
      "Framer Motion",
      "Mapbox GL JS",
      "Supabase",
      "PostgreSQL RLS",
      "Google Gemini AI",
    ],
    schematicType: "koridor",
    links: [
      { label: "OXAKALABS Studio", href: "https://oxakalabs.xyz" },
    ],
  },
  {
    slug: "fortress-fleet-ai",
    indexCode: "SYS-03",
    title: "Fortress Fleet AI",
    subtitle: "Institutional Multi-Agent Governance & Guardrail Platform",
    clientDomain: "Multi-Agent AI · Google Cloud",
    statusBadge: "Live Deployment",
    year: "2026",
    tracks: ["ai-agents", "devops-cloud", "full-stack-saas"],
    primaryTrack: "ai-agents",
    featured: true,
    summary:
      "Built an institutional multi-agent governance platform for the Google Cloud & Devpost All Things Agentic Hackathon using Google Cloud Run, Gemini, Gemma 2, and Supabase pgvector with semantic memory and autonomous tool-use guardrails.",
    challenge:
      "Autonomous LLM agents operating over enterprise tools frequently drift outside policy constraints, lose long-horizon context, or trigger unverified external side effects without deterministic oversight.",
    architectureDecisions: [
      "Deployed containerized multi-agent orchestration services on Google Cloud Run for isolated execution and elastic horizontal scaling.",
      "Paired Google Gemini for high-reasoning orchestration with Gemma 2 models for fast policy screening and guardrail verification.",
      "Implemented persistent semantic memory using Supabase PostgreSQL with pgvector similarity search so agents recall historical decisions and institutional constraints.",
      "Designed explicit autonomous tool-use guardrails that intercept, validate, and audit every tool invocation before execution.",
    ],
    executionHighlights: [
      "Multi-model routing architecture balancing frontier reasoning (Gemini) with lightweight validation passes (Gemma 2).",
      "Vector-indexed institutional memory layer (Supabase pgvector) scoped per governance workspace.",
      "Deterministic pre-execution tool guardrail layer logging rationale, risk posture, and execution outcome.",
      "Built and shipped under hackathon timelines for the Google Cloud & Devpost All Things Agentic Hackathon.",
    ],
    businessImpact: [
      "Demonstrated verifiable institutional governance over autonomous multi-agent tool pipelines.",
      "Reduced hallucinated or policy-violating tool invocations via layered model verification and semantic memory recall.",
      "Delivered a production Cloud Run blueprint transferable to regulated enterprise and FinTech workflows.",
    ],
    stack: [
      "Google Cloud Run",
      "Docker",
      "Google Gemini",
      "Gemma 2",
      "Supabase pgvector",
      "Multi-Agent Orchestration",
      "Tool-Use Guardrails",
      "TypeScript",
      "Next.js",
    ],
    schematicType: "fortress",
    links: [
      { label: "GitHub Profile", href: "https://github.com/Aka4real" },
    ],
  },
  {
    slug: "institutional-crypto-wealth",
    indexCode: "SYS-04",
    title: "Institutional Crypto & Wealth Platform",
    subtitle: "Full-Stack Digital Asset Banking, Live Market Feeds & Yield Engine",
    clientDomain: "NDA FinTech Client",
    statusBadge: "NDA Client",
    isNda: true,
    year: "2024-2025",
    tracks: ["quant-fintech", "full-stack-saas"],
    primaryTrack: "quant-fintech",
    featured: true,
    summary:
      "Engineered a full-stack cryptocurrency banking and portfolio platform featuring real-time WebSocket market ticker tapes, interactive SVG financial charts, native PostgreSQL automated yield-accrual engines, admin governance, and Resend SMTP relays.",
    challenge:
      "An institutional FinTech client required a high-trust wealth and crypto banking interface combining live streaming market feeds, auditable automated yield calculations, and granular administrative governance without fragile third-party chart bloat.",
    architectureDecisions: [
      "Streamed live market ticker feeds over WebSockets with resilient client reconnection and throttled UI hydration.",
      "Authored custom interactive SVG financial charts to eliminate heavy chart-library overhead and guarantee razor-sharp tabular alignment.",
      "Implemented yield-accrual accounting directly inside native PostgreSQL ledger logic for transactional integrity and zero floating-point drift.",
      "Integrated role-based administrative governance controls and transactional Resend SMTP relays for operational alerts and client statements.",
    ],
    executionHighlights: [
      "Real-time WebSocket market ticker tape synchronized across portfolio valuation panels.",
      "Custom interactive SVG financial charting with hover crosshair telemetry and period switches.",
      "Automated PostgreSQL yield-accrual engine with full audit trail and administrative override governance.",
      "Transactional notification pipeline powered by Resend SMTP with strict domain authentication.",
    ],
    businessImpact: [
      "Delivered institutional-grade portfolio visibility and deterministic yield accounting under strict client NDA.",
      "Eliminated manual yield reconciliation spreadsheets through native database-level accrual automation.",
      "Maintained sub-second dashboard responsiveness even during rapid live WebSocket price updates.",
    ],
    stack: [
      "Next.js",
      "TypeScript",
      "WebSockets",
      "Custom Interactive SVG",
      "PostgreSQL",
      "Automated Yield Engines",
      "Admin Governance",
      "Resend SMTP",
    ],
    schematicType: "crypto-wealth",
    links: [],
  },
  {
    slug: "stitch-retail-operations-os",
    indexCode: "SYS-05",
    title: "Stitch Retail Operations OS",
    subtitle: "Multi-Store Inventory, POS Reconciliation & Supplier Operations System",
    clientDomain: "Google Stitch Loop Cohort",
    statusBadge: "Google Cohort",
    year: "2026",
    tracks: ["full-stack-saas"],
    primaryTrack: "full-stack-saas",
    featured: false,
    summary:
      "Developed an end-to-end retail operations management system handling multi-store inventory, POS reconciliation, supplier workflows, and sales analytics; selected into Google's Stitch Loop Early Access program.",
    challenge:
      "Multi-branch retail teams struggle with stock drift between point-of-sale registers, warehouse replenishment orders, and supplier invoices, causing stockouts on fast-moving SKUs and delayed margin visibility.",
    architectureDecisions: [
      "Designed a unified multi-store inventory ledger tying every SKU adjustment to an explicit POS sale, supplier shipment, or branch transfer event.",
      "Built automated end-of-day POS reconciliation views highlighting register variances and stock discrepancies immediately.",
      "Structured supplier procurement workflows alongside branch-level sales analytics for fast restock decisions.",
      "Crafted interface flows accepted into Google's Stitch Loop Early Access cohort.",
    ],
    executionHighlights: [
      "Multi-store stock tracking with real-time branch transfer and low-threshold alerts.",
      "POS reconciliation engine matching daily register totals against SKU depletion records.",
      "Supplier order workflow connecting purchase requests, receipt confirmation, and ledger updates.",
      "Executive sales analytics dashboard surfacing SKU velocity and branch performance.",
    ],
    businessImpact: [
      "Selected into Google's Stitch Loop Early Access program (2026).",
      "Consolidated inventory, POS reconciliation, and supplier procurement into a single retail operating layer.",
      "Reduced branch stock discrepancies and manual end-of-day closing overhead.",
    ],
    stack: [
      "Next.js App Router",
      "TypeScript",
      "Tailwind CSS",
      "PostgreSQL",
      "Multi-Store Inventory",
      "POS Reconciliation",
      "Sales Analytics",
      "Google Stitch Loop",
    ],
    schematicType: "stitch-retail",
    links: [
      { label: "OXAKALABS Studio", href: "https://oxakalabs.xyz" },
    ],
  },
  {
    slug: "quant-forex-crypto-hft",
    indexCode: "SYS-06",
    title: "Quant Forex, Crypto & HFT Suites",
    subtitle: "Algorithmic Execution, Strategy Backtesting & Monte Carlo Risk Engines",
    clientDomain: "Trading Clients & Independent Funds",
    statusBadge: "Client Suites",
    isNda: true,
    year: "2023-Present",
    tracks: ["quant-fintech"],
    primaryTrack: "quant-fintech",
    featured: true,
    summary:
      "Delivered custom algorithmic execution scripts, high-frequency trading (HFT) utilities, prop-firm drawdown calculators, and Python strategy backtesting and Monte Carlo simulation engines for independent traders and funds.",
    challenge:
      "Discretionary and systematic traders deploying capital across Forex, crypto venues, and strict prop-firm evaluations needed deterministic execution scripts and statistically valid stress tests before risking live drawdown limits.",
    architectureDecisions: [
      "Engineered modular Python backtesting pipelines (pandas, numpy, matplotlib) separating signal generation, slippage/spread modeling, and equity-curve telemetry.",
      "Built Monte Carlo path simulators shuffling trade return distributions across thousands of trials to quantify tail risk and probability of hitting prop-firm max drawdown rules.",
      "Developed custom algorithmic execution scripts and HFT utilities focused on deterministic order sizing and latency-sensitive risk cutoffs.",
      "Created interactive prop-firm drawdown calculators enabling rapid pre-trade position sizing under daily and trailing drawdown constraints.",
    ],
    executionHighlights: [
      "Python strategy backtesting engines with realistic spread, commission, and drawdown telemetry.",
      "Monte Carlo simulation suites modeling confidence intervals across 1,000+ resampled trade sequences.",
      "Prop-firm drawdown calculators enforcing daily loss and trailing equity rules.",
      "Custom Forex & Crypto algorithmic execution scripts and HFT monitoring utilities.",
    ],
    businessImpact: [
      "Equipped independent traders and funds with empirical pre-deployment risk validation before live capital allocation.",
      "Eliminated emotional position-sizing errors via deterministic execution and prop-firm rule calculators.",
      "Accelerated strategy research cycles from manual spreadsheet testing to reproducible Python/R pipelines.",
    ],
    stack: [
      "Python",
      "pandas",
      "numpy",
      "matplotlib",
      "R",
      "HFT Execution Utilities",
      "Backtesting Engines",
      "Monte Carlo Simulation",
      "Risk Management",
    ],
    schematicType: "quant-hft",
    links: [],
  },
  {
    slug: "production-ecommerce-builds",
    indexCode: "SYS-07",
    title: "Production E-Commerce Builds",
    subtitle: "Mobile-First Brand Ecosystems, Edge DNS & Automated Checkout Flows",
    clientDomain: "blaireaesthetics.shop · aifycycle.vercel.app",
    statusBadge: "Live Deployments",
    year: "2023-Present",
    tracks: ["full-stack-saas", "devops-cloud"],
    primaryTrack: "full-stack-saas",
    featured: false,
    summary:
      "Shipped fast, mobile-first commercial web applications and brand ecosystems with custom domain and Cloudflare DNS routing, automated checkout flows, and scalable cloud database backends.",
    challenge:
      "Consumer brands migrating off slow template storefronts needed distinctive mobile-first shopping experiences with reliable checkout automation, fast global asset delivery, and full ownership of their customer database.",
    architectureDecisions: [
      "Built mobile-first Next.js storefronts tuned for low-latency page transitions and high mobile conversion readability.",
      "Configured custom domain routing, SSL hardening, and edge caching through Cloudflare DNS and Vercel deployments.",
      "Implemented automated checkout pipelines paired with scalable cloud database backends for order state and catalog management.",
      "Delivered complete brand ecosystems, including blaireaesthetics.shop and aifycycle.vercel.app, under rapid studio timelines.",
    ],
    executionHighlights: [
      "Live commercial deployments at blaireaesthetics.shop and aifycycle.vercel.app.",
      "Custom domain routing and edge security configured via Cloudflare DNS.",
      "Automated checkout flows backed by resilient cloud databases and transactional notifications.",
      "Responsive mobile-first UI architecture designed for frictionless browsing and purchasing.",
    ],
    businessImpact: [
      "Shipped production brand storefronts ready for immediate customer acquisition and scale.",
      "Eliminated bloated storefront scripts in favor of fast, maintainable React/Next.js codebases.",
      "Established repeatable commercial delivery playbooks within OXAKALABS.",
    ],
    stack: [
      "Next.js",
      "React",
      "TypeScript",
      "Tailwind CSS",
      "Cloudflare DNS",
      "Vercel",
      "Automated Checkout",
      "Cloud Databases",
    ],
    schematicType: "ecommerce",
    links: [
      { label: "blaireaesthetics.shop", href: "https://blaireaesthetics.shop" },
      { label: "aifycycle.vercel.app", href: "https://aifycycle.vercel.app" },
    ],
  },
];

export function getProjectBySlug(slug: string): ProjectDossier | undefined {
  return PROJECTS.find((p) => p.slug === slug);
}
