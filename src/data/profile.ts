export type TrackId =
  | "full-stack-saas"
  | "devops-cloud"
  | "ai-agents"
  | "quant-fintech"
  | "healthtech-biomedical";

export interface ServicePillar {
  id: TrackId;
  code: string;
  label: string;
  shortLabel: string;
  tagline: string;
  description: string;
  deliverables: string[];
  stack: string[];
  featuredSlugs: string[];
}

export interface ProfileMetric {
  value: string;
  label: string;
  detail: string;
}

export interface ProfileConfig {
  displayName: string;
  legalName: string;
  monogram: string;
  headlineRole: string;
  subRole: string;
  locationLabel: string;
  timeZone: string;
  utcOffsetLabel: string;
  availabilityText: string;
  email: string;
  /** Primary WhatsApp number exposed publicly on /contact (secondary number stays strictly inside the PDF). */
  whatsappDisplay: string;
  whatsappHref: string;
  githubHandle: string;
  githubUrl: string;
  studio: {
    name: string;
    role: string;
    period: string;
    primaryUrl: string;
    primaryDisplay: string;
    mirrorUrl: string;
    mirrorDisplay: string;
    summary: string;
  };
  resumePdfPath: string;
  resumeFileName: string;
  /**
   * Optional portrait image path (e.g. "/images/akaolisa.jpg").
   * Leave empty to render the Clinical Swiss monogram dossier card.
   */
  portraitUrl?: string;
  /**
   * Optional external profiles: populate any URL here and it automatically appears across Header/Footer/Contact.
   */
  socials: {
    linkedin?: string;
    x?: string;
    devpost?: string;
    upwork?: string;
  };
  bioShort: string;
  empiricalEdge: string;
  metrics: ProfileMetric[];
}

export const PROFILE: ProfileConfig = {
  displayName: "Akaolisa Enwedo",
  legalName: "Enwedo Akaolisa Gift",
  monogram: "AE",
  headlineRole:
    "Full-Stack, DevOps, AI Agent & Quantitative Systems Engineer",
  subRole:
    "Founder at OXAKALABS · DevOps & Cloud Engineer · Licensed Biomedical Scientist (B.MLS)",
  locationLabel: "Remote Worldwide",
  timeZone: "Africa/Lagos",
  utcOffsetLabel: "UTC+1",
  availabilityText: "Available for Remote Contracts & Advisory",
  email: "akaolisaenwedo4real@gmail.com",
  whatsappDisplay: "+234 811 995 3474",
  whatsappHref: "https://wa.me/2348119953474",
  githubHandle: "github.com/Aka4real",
  githubUrl: "https://github.com/Aka4real",
  studio: {
    name: "OXAKALABS",
    role: "Founder & Principal Engineer",
    period: "2022-Present",
    primaryUrl: "https://oxakalabs.xyz",
    primaryDisplay: "oxakalabs.xyz",
    mirrorUrl: "https://oxakalabs.vercel.app",
    mirrorDisplay: "oxakalabs.vercel.app",
    summary:
      "Independent product engineering studio shipping full-stack SaaS platforms, hardened DevOps & cloud infrastructure, autonomous multi-agent systems, Solana derivatives & native Android mobile apps, algorithmic trading tooling, and clinical laboratory QMS solutions for international clients.",
  },
  resumePdfPath: "/resume/Akaolisa-Enwedo-Resume.pdf",
  resumeFileName: "Akaolisa-Enwedo-Resume.pdf",
  portraitUrl: undefined,
  socials: {
    linkedin: undefined,
    x: undefined,
    devpost: undefined,
    upwork: undefined,
  },
  bioShort:
    "Founder at OXAKALABS, DevOps & cloud infrastructure engineer, and licensed Biomedical Scientist (B.MLS) shipping Next.js SaaS platforms, native Kotlin/Solana Mobile apps, clinical lab QMS systems, multi-agent pipelines, and quantitative derivatives engines.",
  empiricalEdge:
    "Trained as a licensed Medical Laboratory Scientist (B.MLS, Clinical Chemistry) and Lead Intern Coordinator directing 250+ clinical trainees, bringing laboratory calibration discipline, strict data validation, and empirical rigor to every production software and infrastructure release.",
  metrics: [
    {
      value: "4+ Yrs",
      label: "OXAKALABS Delivery",
      detail: "End-to-end SaaS, DevOps, AI, Mobile & Quant systems since 2022",
    },
    {
      value: "10",
      label: "Shipped Systems",
      detail:
        "LabVigil QMS, ProbOption Solana, SolVelt Android, G-Gravitator, Freight OS, Agentic AI & HFT",
    },
    {
      value: "250+",
      label: "Clinical Trainees",
      detail: "100+ MLS interns & 150+ university students coordinated",
    },
    {
      value: "05",
      label: "Core Verticals",
      detail: "Full-Stack SaaS · DevOps & Cloud · AI Agents · Quant · Biomedical",
    },
  ],
};

export const SERVICE_PILLARS: ServicePillar[] = [
  {
    id: "full-stack-saas",
    code: "01",
    label: "Full-Stack SaaS & Cloud Web Apps",
    shortLabel: "Full-Stack SaaS",
    tagline:
      "Production web architecture from database schema to zero-downtime edge deployment.",
    description:
      "End-to-end architecture and shipping of multi-tenant web applications, real-time operational dashboards, and commercial brand ecosystems with strict Row-Level Security, resilient cloud databases, and automated email/DNS pipelines.",
    deliverables: [
      "Multi-tenant Next.js App Router SaaS platforms",
      "PostgreSQL schema design, Supabase RLS & Auth hardening",
      "Real-time WebSocket & REST telemetry interfaces",
      "Production APIs, transactional Resend SMTP & Cloudflare routing",
    ],
    stack: [
      "Next.js (App Router)",
      "React",
      "TypeScript",
      "Node.js",
      "Tailwind CSS",
      "Framer Motion",
      "Supabase (PostgreSQL, RLS, Auth)",
      "REST & WebSockets",
      "Vercel",
      "Cloudflare DNS",
      "Resend SMTP",
    ],
    featuredSlugs: [
      "labvigil",
      "proboption",
      "g-gravitator",
      "koridor-engine-os",
    ],
  },
  {
    id: "devops-cloud",
    code: "02",
    label: "DevOps & Cloud Infrastructure",
    shortLabel: "DevOps & Cloud",
    tagline:
      "Zero-downtime deployment pipelines, hardened Linux infrastructure, and observable cloud runtimes.",
    description:
      "Full-lifecycle DevOps and infrastructure engineering spanning containerized Docker workloads, self-hosted Linux VPS and Coolify clusters, Cloudflare Workers/KV/D1 edge proxies, Google Cloud Run services, Atlassian Forge zero-egress runtimes, and automated GitHub Actions CI/CD release gates.",
    deliverables: [
      "Docker containerization, standalone Next.js builds & Google Cloud Run services",
      "Zero-key Cloudflare Workers (Hono, KV, D1) & self-hosted Coolify/VPS clusters",
      "Automated GitHub Actions CI/CD pipelines, preview builds & release verification",
      "Cloudflare DNS/WAF edge hardening, SSL/TLS routing, Resend SPF/DKIM & observability",
    ],
    stack: [
      "Docker",
      "Linux VPS (Ubuntu)",
      "Coolify",
      "Google Cloud Run",
      "Cloudflare Workers / KV / D1",
      "Atlassian Forge (Zero-Egress)",
      "GitHub Actions CI/CD",
      "Cloudflare DNS & Edge",
      "Nginx / Reverse Proxy",
      "Vercel",
      "PostgreSQL RLS & Migrations",
      "Resend SMTP / SPF / DKIM",
      "Secret & Env Hardening",
      "Runtime Telemetry",
    ],
    featuredSlugs: [
      "solvelt",
      "proboption",
      "g-gravitator",
      "fortress-fleet-ai",
    ],
  },
  {
    id: "ai-agents",
    code: "03",
    label: "AI Agents & LLM Orchestration",
    shortLabel: "AI Agents & LLMs",
    tagline:
      "Autonomous multi-agent pipelines built with semantic memory, tool guardrails, and RLHF rigor.",
    description:
      "Design and deployment of production agentic workflows combining frontier cloud models, local open-weight runtimes, pgvector semantic retrieval, and Model Context Protocol (MCP) tool servers evaluated against strict quality rubrics.",
    deliverables: [
      "Institutional multi-agent orchestration & tool-use guardrails",
      "Hybrid RAG pipelines with Supabase pgvector semantic memory",
      "Atlassian Rovo QA agents & Model Context Protocol (MCP) integrations",
      "Local LLM deployment (Ollama, LM Studio), QLoRA/Unsloth fine-tuning & RLHF",
    ],
    stack: [
      "Multi-Agent Systems",
      "Google Gemini API (3.8 Flash / 4 Argon)",
      "Gemma 2/4",
      "Qwen",
      "RAG & pgvector",
      "Model Context Protocol (MCP)",
      "Atlassian Rovo & MCP Tools",
      "Ollama",
      "LM Studio",
      "QLoRA / Unsloth",
      "RLHF Evaluation",
    ],
    featuredSlugs: [
      "labvigil",
      "g-gravitator",
      "fortress-fleet-ai",
      "koridor-engine-os",
    ],
  },
  {
    id: "quant-fintech",
    code: "04",
    label: "Quant Trading, Crypto & FinTech",
    shortLabel: "Quant & FinTech",
    tagline:
      "Low-latency execution tooling, stochastic derivatives engines, and native Solana Mobile apps.",
    description:
      "Custom algorithmic execution scripts, Solana/Anchor zero-copy options and event perpetuals, native Kotlin Solana Mobile POS/RWA apps, quantitative strategy backtesting suites, Monte Carlo risk simulators, and real-time crypto/FinTech interfaces.",
    deliverables: [
      "Solana / Anchor zero-copy derivatives (BVN options & resolution-aware event perps)",
      "Native Kotlin Solana Mobile apps (MWA, verified USDC POS, RWA X-Ray, Glance widgets)",
      "Python strategy backtesting, Monte Carlo risk simulators & HFT execution utilities",
      "Live WebSocket orderbooks, SVG financial charts & SIWS-verified leaderboards",
    ],
    stack: [
      "Solana / Anchor (Rust)",
      "BVN Options & Event Perps",
      "Kotlin / Solana Mobile (MWA)",
      "Algorithmic Trading / HFT",
      "Python (pandas, numpy, matplotlib)",
      "R",
      "Backtesting Engines",
      "Monte Carlo Simulators",
      "WebSocket Orderbooks",
      "PostgreSQL Yield Engines",
    ],
    featuredSlugs: [
      "proboption",
      "solvelt",
      "institutional-crypto-wealth",
      "quant-forex-crypto-hft",
    ],
  },
  {
    id: "healthtech-biomedical",
    code: "05",
    label: "HealthTech & Biomedical Science",
    shortLabel: "Biomedical & HealthTech",
    tagline:
      "Empirical clinical discipline applied to diagnostic software, biostatistics, and LIS workflows.",
    description:
      "Licensed Medical Laboratory Scientist (B.MLS, Clinical Chemistry) bridging wet-lab diagnostic reality with modern software: ISO 15189-style QMS platforms on Atlassian Forge, Westgard multi-rule engines, CLSI EP26 drift tracking, biostatistics, and scientific research.",
    deliverables: [
      "Zero-PHI clinical lab QMS & closed-loop CAPA platforms (Atlassian Forge / Jira)",
      "Westgard 14-rule IQC engines, CLSI EP26 drift & 17-signal root-cause triangulation",
      "Biomedical data analytics, clinical validation & biostatistics",
      "Post-market surveillance & scientific/clinical research writing",
    ],
    stack: [
      "Clinical Chemistry",
      "Westgard Multi-Rules & CLSI EP26",
      "CLIA 2025 / ISO 15189 QMS",
      "Atlassian Forge Zero-PHI",
      "Laboratory Information Systems (LIS)",
      "Biostatistics (Python / R)",
      "Diagnostic Validation",
      "Post-Market Surveillance",
    ],
    featuredSlugs: ["labvigil", "fortress-fleet-ai"],
  },
];
