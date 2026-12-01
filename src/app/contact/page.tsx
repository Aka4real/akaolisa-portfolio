import { Suspense } from "react";
import type { Metadata } from "next";
import { ContactForm } from "@/components/contact/ContactForm";
import { buildPageMetadata } from "@/lib/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Contact, Scheduling & Project Inquiry",
  description:
    "Book an interview via Calendly or live Schedule Book, or send a Full-Stack SaaS, DevOps & Cloud, Multi-Agent AI, Quantitative FinTech, or HealthTech brief to Akaolisa Enwedo (OXAKALABS).",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      <header className="mb-10 border-b border-[var(--border-hairline)] pb-8">
        <h1 className="text-[clamp(2rem,3.2vw,2.75rem)] font-medium leading-[1.1] tracking-[-0.03em] text-[var(--ink-primary)]">
          Start a Project or Schedule an Interview
        </h1>
        <p className="mt-4 max-w-[62ch] text-[16.5px] leading-[1.62] text-[var(--ink-secondary)]">
          Available remotely worldwide from UTC+1 for technical interviews,
          full-stack SaaS builds, DevOps &amp; cloud infrastructure engineering,
          multi-agent AI pipelines, algorithmic trading tooling, and advisory.
          Send a structured brief or lock in a live call slot directly below.
        </p>
      </header>

      <Suspense
        fallback={
          <div className="surface-elevated rounded-[var(--radius-lg)] p-8 font-mono text-xs text-[var(--ink-muted)]">
            Loading inquiry workbench...
          </div>
        }
      >
        <ContactForm />
      </Suspense>
    </div>
  );
}
