"use client";

import {
  ArrowSquareOut,
  Clock,
  DownloadSimple,
  Eye,
  FilePdf,
  Users,
} from "@phosphor-icons/react";
import type { AdminDashboardSnapshot } from "@/lib/telemetry/types";
import { KpiInstrumentCard, ProportionalBarList } from "../AdminCharts";
import {
  countryFlag,
  formatDateTime,
  formatDurationMs,
  formatDurationSec,
  formatEventTypeLabel,
  formatNumber,
  formatRelativeTime,
  getSeverityStyle,
} from "../adminFormat";

interface ResumeAnalyticsViewProps {
  data: AdminDashboardSnapshot;
  onSelectIp: (ip: string) => void;
}

export function ResumeAnalyticsView({
  data,
  onSelectIp,
}: ResumeAnalyticsViewProps) {
  const { kpis, resumeAnalytics, activeVisitors } = data;
  const currentlyViewingResume = activeVisitors.filter((v) => v.isViewingResume);

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      {/* Live "Viewing Resume Right Now" Banner */}
      <section
        className={`min-w-0 rounded-[var(--radius-md)] border p-4 ${
          currentlyViewingResume.length > 0
            ? "border-[var(--status-positive-border)] bg-[var(--status-positive-bg)]"
            : "border-[var(--border-hairline)] bg-[var(--bg-surface)]"
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3 sm:items-center">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--accent-border)] bg-[var(--bg-surface)] text-[var(--accent)]">
              <FilePdf size={18} weight="bold" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                {currentlyViewingResume.length > 0
                  ? `${currentlyViewingResume.length} Visitor${currentlyViewingResume.length === 1 ? "" : "s"} Actively Viewing Your Resume Right Now`
                  : "Live Resume Viewer Monitor Active"}
              </h2>
              <p className="font-mono text-[11px] text-[var(--ink-secondary)]">
                Tracking in-app PDF previews, dwell time, new-tab opens, button downloads, and direct PDF URL access via /api/resume.
              </p>
            </div>
          </div>

          <a
            href="/api/admin/export?type=resume_csv"
            className="btn-press inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-deep)] sm:w-auto sm:py-1.5"
          >
            <DownloadSimple size={13} weight="bold" />
            Export Resume CSV
          </a>
        </div>

        {currentlyViewingResume.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {currentlyViewingResume.map((v) => (
              <button
                key={v.sessionId}
                type="button"
                onClick={() => onSelectIp(v.ip)}
                className="btn-press inline-flex max-w-full flex-wrap items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--status-positive-border)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs text-[var(--ink-primary)]"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--status-positive)]" />
                <strong className="break-all text-[var(--accent-deep)]">
                  {v.ip}
                </strong>
                <span className="text-[var(--ink-muted)]">
                  {countryFlag(v.geo.country)} {v.geo.city}
                </span>
                <span className="font-semibold text-[var(--status-positive)]">
                  {formatDurationSec(v.resumeDwellSeconds ?? 1)} open
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <KpiInstrumentCard
          label="Total Resume Views"
          value={kpis.resumeViews}
          tone="accent"
          sublabel={`${kpis.resumeModalOpens} modal · ${kpis.resumeNewTabs} new tab · ${kpis.resumeDirectViews} direct`}
          icon={<Eye size={15} weight="bold" />}
        />
        <KpiInstrumentCard
          label="Total Resume Downloads"
          value={kpis.resumeDownloads}
          tone="positive"
          sublabel={`${kpis.resumeUniqueIps} unique IPs engaged with CV`}
          icon={<DownloadSimple size={15} weight="bold" />}
        />
        <KpiInstrumentCard
          label="Visitor → CV Conversion"
          value={`${kpis.resumeConversionPct}%`}
          sublabel="Share of unique IPs viewing or downloading CV"
          icon={<Users size={15} weight="bold" />}
        />
        <KpiInstrumentCard
          label="Average CV Read Dwell"
          value={formatDurationMs(kpis.avgResumeReadMs)}
          sublabel="Measured on in-app ResumeModal sessions"
          icon={<Clock size={15} weight="bold" />}
        />
      </div>

      {/* Conversion Funnel + Source Breakdowns */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="surface-elevated min-w-0 rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-4 sm:p-5 lg:col-span-5">
          <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
            Resume Engagement Funnel
          </h3>
          <p className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
            Unique IP progression from visit to PDF download
          </p>

          <div className="mt-5 space-y-4">
            {resumeAnalytics.funnel.map((step, i) => (
              <div key={step.stage} className="min-w-0">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate font-medium text-[var(--ink-primary)]">
                    {step.stage}
                  </span>
                  <span className="shrink-0 font-mono font-semibold tabular-nums text-[var(--ink-primary)]">
                    {formatNumber(step.count)}{" "}
                    <span className="font-normal text-[var(--ink-muted)]">
                      ({step.pctOfVisitors}%)
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(step.count > 0 ? 5 : 0, step.pctOfVisitors)}%`,
                      backgroundColor:
                        i === 3
                          ? "var(--status-positive)"
                          : i === 2
                            ? "var(--accent-deep)"
                            : i === 1
                              ? "var(--accent)"
                              : "var(--ink-primary)",
                    }}
                  />
                </div>
                <p className="mt-1 font-mono text-[10.5px] text-[var(--ink-muted)]">
                  {step.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="surface-elevated min-w-0 rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-4 sm:p-5 lg:col-span-3">
          <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
            Downloads by Source
          </h3>
          <p className="mt-0.5 mb-4 font-mono text-[11px] text-[var(--ink-muted)]">
            Which CTA converted the download
          </p>
          <ProportionalBarList
            items={resumeAnalytics.downloadsBySource}
            accentColor="var(--status-positive)"
            emptyLabel="No downloads recorded yet."
          />
        </section>

        <section className="surface-elevated min-w-0 rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-4 sm:p-5 lg:col-span-4">
          <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
            Resume Views by Channel
          </h3>
          <p className="mt-0.5 mb-4 font-mono text-[11px] text-[var(--ink-muted)]">
            In-app modal vs new tab vs direct PDF link
          </p>
          <ProportionalBarList
            items={resumeAnalytics.viewsBySource}
            accentColor="var(--accent)"
            emptyLabel="No resume views recorded yet."
          />
        </section>
      </div>

      {/* Top Resume-Engaged IPs */}
      <section className="surface-elevated min-w-0 rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              IPs That Viewed or Downloaded Your Resume
            </h3>
            <p className="font-mono text-[11px] text-[var(--ink-muted)]">
              Ranked by downloads, views, and live status · Tap any item for complete IP timeline
            </p>
          </div>
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
            {resumeAnalytics.topResumeIps.length} IP
            {resumeAnalytics.topResumeIps.length === 1 ? "" : "s"}
          </span>
        </div>

        {/* Mobile Resume IP Cards (< md) */}
        <div className="space-y-2.5 md:hidden">
          {resumeAnalytics.topResumeIps.length === 0 ? (
            <p className="py-8 text-center font-mono text-xs text-[var(--ink-muted)]">
              No resume views or downloads logged in this window yet.
            </p>
          ) : (
            resumeAnalytics.topResumeIps.map((p) => (
              <button
                key={p.ip}
                type="button"
                onClick={() => onSelectIp(p.ip)}
                className="btn-press block w-full rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-left text-xs hover:border-[var(--accent-border)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-mono font-semibold tabular-nums text-[var(--accent-deep)]">
                      {p.isViewingResumeNow && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--status-positive)]" />
                      )}
                      <span className="break-all">{p.ip}</span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[var(--ink-primary)]">
                      {countryFlag(p.geo.country)} {p.geo.city},{" "}
                      {p.geo.countryName}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-[var(--ink-muted)]">
                    {formatRelativeTime(p.lastSeenAt)}
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-4 gap-1.5 rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-2 text-center font-mono tabular-nums">
                  <div>
                    <span className="block text-[9px] uppercase text-[var(--ink-muted)]">
                      Visits
                    </span>
                    <span className="text-[11px] text-[var(--ink-secondary)]">
                      {p.visitCount}×
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] uppercase text-[var(--ink-muted)]">
                      Views
                    </span>
                    <span className="text-[11px] font-semibold text-[var(--ink-primary)]">
                      {p.resumeViews}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] uppercase text-[var(--ink-muted)]">
                      DL
                    </span>
                    <span className="text-[11px] font-semibold text-[var(--status-positive)]">
                      {p.resumeDownloads}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] uppercase text-[var(--ink-muted)]">
                      Dwell
                    </span>
                    <span className="text-[11px] text-[var(--ink-secondary)]">
                      {formatDurationMs(p.resumeViewDurationMs)}
                    </span>
                  </div>
                </div>

                <p className="mt-1.5 truncate font-mono text-[10px] text-[var(--ink-muted)]">
                  Referrer: {p.topReferrer}
                  {p.resumeNewTabs > 0 ? ` · ${p.resumeNewTabs} new tab` : ""}
                </p>
              </button>
            ))
          )}
        </div>

        {/* Tablet / Desktop Resume IPs Table (>= md) */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                <th className="py-2 pr-3 font-medium">IP Address</th>
                <th className="py-2 pr-3 font-medium">Location</th>
                <th className="py-2 pr-3 font-medium">Site Visits</th>
                <th className="py-2 pr-3 font-medium">CV Views</th>
                <th className="py-2 pr-3 font-medium">CV Downloads</th>
                <th className="py-2 pr-3 font-medium">Read Dwell</th>
                <th className="py-2 pr-3 font-medium">Referrer</th>
                <th className="py-2 text-right font-medium">Last Activity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {resumeAnalytics.topResumeIps.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-8 text-center font-mono text-xs text-[var(--ink-muted)]"
                  >
                    No resume views or downloads logged in this window yet.
                  </td>
                </tr>
              ) : (
                resumeAnalytics.topResumeIps.map((p) => (
                  <tr
                    key={p.ip}
                    onClick={() => onSelectIp(p.ip)}
                    className="cursor-pointer transition-colors hover:bg-[var(--bg-subtle)]/70"
                  >
                    <td className="py-2.5 pr-3 font-mono font-semibold tabular-nums text-[var(--accent-deep)]">
                      <div className="flex items-center gap-1.5">
                        {p.isViewingResumeNow && (
                          <span className="h-2 w-2 rounded-full bg-[var(--status-positive)]" />
                        )}
                        {p.ip}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-[var(--ink-primary)]">
                      {countryFlag(p.geo.country)} {p.geo.city},{" "}
                      {p.geo.countryName}
                    </td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-[var(--ink-secondary)]">
                      {p.visitCount}×
                    </td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-[var(--ink-primary)]">
                      {p.resumeViews}
                      {p.resumeNewTabs > 0 && (
                        <span className="ml-1 inline-flex items-center gap-0.5 text-[10px] text-[var(--ink-muted)]">
                          (<ArrowSquareOut size={10} /> {p.resumeNewTabs})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-semibold tabular-nums text-[var(--status-positive)]">
                      {p.resumeDownloads}
                    </td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-[var(--ink-secondary)]">
                      {formatDurationMs(p.resumeViewDurationMs)}
                    </td>
                    <td className="py-2.5 pr-3 text-[var(--ink-secondary)]">
                      {p.topReferrer}
                    </td>
                    <td className="py-2.5 text-right font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
                      {formatRelativeTime(p.lastSeenAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Chronological Resume Access Log */}
      <section className="surface-elevated min-w-0 rounded-[var(--radius-md)] border border-[var(--border-hairline)] p-4 sm:p-5">
        <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
          Chronological Resume Access Audit Log
        </h3>
        <p className="mt-0.5 mb-3 font-mono text-[11px] text-[var(--ink-muted)]">
          Every preview open, dwell duration, new-tab open, direct URL hit, and PDF download
        </p>

        {/* Mobile Resume Audit Cards (< md) */}
        <div className="max-h-[420px] space-y-2 overflow-y-auto md:hidden">
          {resumeAnalytics.recentResumeEvents.length === 0 ? (
            <p className="py-8 text-center font-mono text-xs text-[var(--ink-muted)]">
              No resume events logged yet.
            </p>
          ) : (
            resumeAnalytics.recentResumeEvents.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onSelectIp(ev.ip)}
                className="btn-press block w-full rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 text-left text-xs hover:border-[var(--accent-border)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-medium ${getSeverityStyle(ev.severity)}`}
                  >
                    {formatEventTypeLabel(ev.type)}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-[var(--ink-muted)]">
                    {formatDateTime(ev.timestamp)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-xs font-semibold tabular-nums text-[var(--accent-deep)]">
                    {ev.ip}
                  </span>
                  <span className="truncate text-[11px] text-[var(--ink-secondary)]">
                    {countryFlag(ev.geo.country)} {ev.geo.city}, {ev.geo.country}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 font-mono text-[10px] text-[var(--ink-muted)]">
                  <span className="truncate">
                    {ev.source || "—"}
                    {ev.durationMs ? ` · ${formatDurationMs(ev.durationMs)}` : ""}
                  </span>
                  <span className="shrink-0">
                    {ev.device.browser}/{ev.device.os}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Tablet / Desktop Resume Audit Table (>= md) */}
        <div className="hidden max-h-[380px] overflow-auto md:block">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="sticky top-0 bg-[var(--bg-surface)]">
              <tr className="border-b border-[var(--border-hairline)] font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                <th className="py-2 pr-3 font-medium">Timestamp</th>
                <th className="py-2 pr-3 font-medium">Action</th>
                <th className="py-2 pr-3 font-medium">IP Address</th>
                <th className="py-2 pr-3 font-medium">Location</th>
                <th className="py-2 pr-3 font-medium">Source / Dwell</th>
                <th className="py-2 font-medium">Device</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {resumeAnalytics.recentResumeEvents.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center font-mono text-xs text-[var(--ink-muted)]"
                  >
                    No resume events logged yet.
                  </td>
                </tr>
              ) : (
                resumeAnalytics.recentResumeEvents.map((ev) => (
                  <tr
                    key={ev.id}
                    onClick={() => onSelectIp(ev.ip)}
                    className="cursor-pointer hover:bg-[var(--bg-subtle)]/60"
                  >
                    <td className="py-2 pr-3 font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
                      {formatDateTime(ev.timestamp)}
                    </td>
                    <td className="py-2 pr-3">
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-medium ${getSeverityStyle(ev.severity)}`}
                      >
                        {formatEventTypeLabel(ev.type)}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono text-xs font-semibold tabular-nums text-[var(--accent-deep)]">
                      {ev.ip}
                    </td>
                    <td className="py-2 pr-3 text-[var(--ink-secondary)]">
                      {countryFlag(ev.geo.country)} {ev.geo.city},{" "}
                      {ev.geo.country}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-[var(--ink-secondary)]">
                      {ev.source || "—"}
                      {ev.durationMs
                        ? ` · ${formatDurationMs(ev.durationMs)}`
                        : ""}
                    </td>
                    <td className="py-2 font-mono text-[10.5px] text-[var(--ink-muted)]">
                      {ev.device.browser} / {ev.device.os}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
