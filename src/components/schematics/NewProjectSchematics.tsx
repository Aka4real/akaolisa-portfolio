"use client";

import { useMemo, useState } from "react";
import {
  BlurCrossfade,
  ClipSegmentedTabs,
  type SegmentedTabOption,
} from "@/components/ui/MotionPrimitives";

interface SchematicProps {
  compact?: boolean;
}

/* ========================================================================== */
/*  1. LABVIGIL — WESTGARD 2_2s LOCK, LEVEY-JENNINGS & 17-SIGNAL ROOT CAUSE   */
/* ========================================================================== */

type LabRunState = "run9" | "run10";

const LAB_RUN_OPTIONS: ReadonlyArray<SegmentedTabOption<LabRunState>> = [
  { value: "run9", label: "Run 9 · 1_2s Warn" },
  { value: "run10", label: "Inject Run 10 · 2_2s Lock" },
];

const HBA1C_L1_BASE_Z = [-0.42, 0.25, -0.18, 0.61, 0.34, 0.92, 1.18, 1.44, 2.18];
const HBA1C_RUN10_Z = 2.52;

const ROOT_CAUSE_SUSPECTS = [
  {
    rank: "#1",
    category: "Reagent Lot",
    score: "7 pt · High",
    evidence: "LOT-LFT-SHIFT-26 opened 5 runs ago; peer assay shifted same sign.",
    tone: "danger" as const,
  },
  {
    rank: "#2",
    category: "Control Material",
    score: "3 pt · Med",
    evidence: "Open-vial stability at 35d (limit 30d) for L2 control serum.",
    tone: "warning" as const,
  },
  {
    rank: "#3",
    category: "Calibration Curve",
    score: "1 pt · Low",
    evidence: "Latest factor 1.18 / r² = 0.965 queued post-calibration QC.",
    tone: "neutral" as const,
  },
];

const CAPA_GATE_ITEMS = [
  "Root Cause",
  "Corrective Action",
  "Repeat QC Pass",
  "RCV Lookback",
  "Supervisor Sign-Off",
];

export function LabVigilSchematic({ compact = false }: SchematicProps) {
  const [state, setState] = useState<LabRunState>("run10");
  const isLocked = state === "run10";

  const points = useMemo(() => {
    const zs = isLocked
      ? [...HBA1C_L1_BASE_Z, HBA1C_RUN10_Z]
      : HBA1C_L1_BASE_Z;
    return zs.map((z, idx) => ({
      run: idx + 1,
      z,
      x: 48 + idx * 55,
      y: 92 - z * 22,
    }));
  }, [isLocked]);

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  const shellClass = compact
    ? "w-full overflow-hidden rounded-[var(--radius-sm)] bg-[var(--bg-canvas)] ring-1 ring-inset ring-[var(--border-hairline)]"
    : "w-full overflow-hidden rounded-[var(--radius-md)] bg-[var(--bg-surface)]";

  return (
    <div className={shellClass}>
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-4 py-2.5 font-mono text-[11px]">
        <span className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]">
          <span
            className="h-2 w-2 rounded-full"
            style={{
              backgroundColor: isLocked
                ? "var(--status-danger-solid)"
                : "var(--status-warning-solid)",
            }}
            aria-hidden="true"
          />
          LABVIGIL LEVEY-JENNINGS &amp; CAPA GATE
        </span>

        <span
          className="rounded-[var(--radius-xs)] px-2 py-0.5 text-[10px] font-semibold"
          style={
            isLocked
              ? {
                  backgroundColor: "var(--status-danger-bg)",
                  color: "var(--status-danger)",
                }
              : {
                  backgroundColor: "var(--status-warning-bg)",
                  color: "var(--status-warning)",
                }
          }
        >
          {isLocked ? "OUT_OF_CONTROL · 2_2s" : "WARNING · 1_2s"}
        </span>
      </div>

      {/* Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-2.5">
        <ClipSegmentedTabs
          options={LAB_RUN_OPTIONS}
          value={state}
          onChange={setState}
          ariaLabel="Simulate LabVigil Westgard run progression"
          size="sm"
          variant="surface"
        />
        <span className="font-mono text-[10px] text-[var(--ink-muted)]">
          HBA1C L1 · Zero-PHI Forge SQL · Runs on Atlassian
        </span>
      </div>

      {/* Levey-Jennings SVG Chart */}
      <div className="px-3 pt-3 pb-2 sm:px-4">
        <svg
          viewBox="0 0 600 184"
          className="block h-auto w-full"
          role="img"
          aria-label="Interactive Levey-Jennings control chart stepping from Run 9 1-2s warning to Run 10 2-2s rejection and assay lock"
        >
          {/* ±2SD warning band & ±3SD control limits */}
          <rect
            x="40"
            y={92 - 2 * 22}
            width="536"
            height={4 * 22}
            fill="rgba(19, 111, 58, 0.045)"
          />
          {[3, 2, 1, 0, -1, -2, -3].map((sd) => {
            const y = 92 - sd * 22;
            const stroke =
              Math.abs(sd) === 3
                ? "rgba(180, 35, 24, 0.48)"
                : Math.abs(sd) === 2
                  ? "rgba(180, 83, 9, 0.45)"
                  : sd === 0
                    ? "rgba(15, 20, 30, 0.28)"
                    : "rgba(15, 20, 30, 0.10)";
            return (
              <g key={sd}>
                <line
                  x1="40"
                  y1={y}
                  x2="576"
                  y2={y}
                  stroke={stroke}
                  strokeWidth={sd === 0 ? 1.25 : 1}
                  strokeDasharray={Math.abs(sd) === 2 ? "4 3" : Math.abs(sd) === 3 ? "2 2" : undefined}
                />
                <text
                  x="33"
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="9"
                  fontFamily="var(--font-geist-mono), monospace"
                  fill="var(--ink-muted)"
                >
                  {sd === 0 ? "μ" : `${sd > 0 ? "+" : ""}${sd}SD`}
                </text>
              </g>
            );
          })}

          {/* Series Path */}
          <polyline
            fill="none"
            stroke="var(--ink-primary)"
            strokeOpacity="0.55"
            strokeWidth="1.75"
            points={polyline}
          />

          {/* Run 9 -> Run 10 Rejection Highlight Segment */}
          {isLocked && (
            <line
              x1={points[8].x}
              y1={points[8].y}
              x2={points[9].x}
              y2={points[9].y}
              stroke="var(--status-danger-solid)"
              strokeWidth="2.4"
            />
          )}

          {/* Plot Points */}
          {points.map((pt) => {
            const isWarn = pt.run === 9;
            const isReject = pt.run === 10 && isLocked;
            const fill = isReject
              ? "var(--status-danger-solid)"
              : isWarn
                ? "var(--status-warning-solid)"
                : "var(--accent-solid)";
            return (
              <g key={pt.run}>
                {(isWarn || isReject) && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="8"
                    fill={isReject ? "rgba(180,35,24,0.16)" : "rgba(180,83,9,0.16)"}
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isReject ? 4.8 : 4}
                  fill={fill}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <text
                  x={pt.x}
                  y="174"
                  textAnchor="middle"
                  fontSize="9"
                  fontFamily="var(--font-geist-mono), monospace"
                  fill="var(--ink-muted)"
                >
                  R{pt.run}
                </text>
                {(isWarn || isReject) && (
                  <text
                    x={pt.x}
                    y={pt.y - 11}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="600"
                    fontFamily="var(--font-geist-mono), monospace"
                    fill={isReject ? "var(--status-danger)" : "var(--status-warning)"}
                  >
                    +{pt.z.toFixed(2)}σ
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Diagnostic Footer */}
      {!compact ? (
        <BlurCrossfade contentKey={state}>
          <div className="grid gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:grid-cols-12">
            <div className="sm:col-span-8">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[var(--ink-muted)]">
                {isLocked
                  ? "17-Signal Root-Cause Investigator (Auto-Triggered)"
                  : "Single Warning Observed — Monitor Next Run"}
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {ROOT_CAUSE_SUSPECTS.map((s) => (
                  <div
                    key={s.rank}
                    className="rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5"
                  >
                    <div className="flex items-baseline justify-between gap-1 font-mono text-[10px]">
                      <span className="font-semibold text-[var(--ink-primary)]">
                        {s.rank} {s.category}
                      </span>
                      <span
                        style={{
                          color: isLocked
                            ? s.tone === "danger"
                              ? "var(--status-danger)"
                              : s.tone === "warning"
                                ? "var(--status-warning)"
                                : "var(--ink-muted)"
                            : "var(--ink-muted)",
                        }}
                      >
                        {isLocked ? s.score : "Standby"}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[var(--ink-secondary)]">
                      {s.evidence}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[var(--radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 sm:col-span-4">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[var(--ink-muted)]">
                5-Point Jira CAPA Gate
              </p>
              <ul className="mt-2 space-y-1 font-mono text-[10.5px]">
                {CAPA_GATE_ITEMS.map((item, i) => {
                  const done = isLocked ? i === 0 : i < 3;
                  return (
                    <li
                      key={item}
                      className="flex items-center justify-between text-[var(--ink-secondary)]"
                    >
                      <span>{item}</span>
                      <span
                        style={{
                          color: done
                            ? "var(--status-positive)"
                            : "var(--status-danger)",
                        }}
                      >
                        {done ? "READY" : "LOCKED"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </BlurCrossfade>
      ) : (
        <div className="flex items-center justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 px-4 py-2 font-mono text-[10.5px] text-[var(--ink-secondary)]">
          <span>
            {isLocked
              ? "Auto-linked Jira CAPA + 17-signal suspect ranking"
              : "Run 9 breached +2SD (1_2s); awaiting Run 10 check"}
          </span>
          <span className="shrink-0 tabular-nums text-[var(--accent-deep)]">
            51 SQL Tables
          </span>
        </div>
      )}
    </div>
  );
}

/* ========================================================================== */
/*  2. PROBOPTION V3.1 — BVN PROTECTED BET FLOOR & L_max(P, τ) LEVERAGE       */
/* ========================================================================== */

type ProbMode = "protected" | "perps";
type StrikeKey = "35" | "50" | "65";
type TauKey = "48" | "18" | "6" | "2";

const PROB_MODE_OPTIONS: ReadonlyArray<SegmentedTabOption<ProbMode>> = [
  { value: "protected", label: "BVN Protected Bet" },
  { value: "perps", label: "Event Perps L_max" },
];

const STRIKE_OPTIONS: ReadonlyArray<SegmentedTabOption<StrikeKey>> = [
  { value: "35", label: "35¢ Floor" },
  { value: "50", label: "50¢ Floor" },
  { value: "65", label: "65¢ Floor" },
];

const TAU_OPTIONS: ReadonlyArray<SegmentedTabOption<TauKey>> = [
  { value: "48", label: "48h Left" },
  { value: "18", label: "18h Left" },
  { value: "6", label: "6h Left" },
  { value: "2", label: "2h Cutoff" },
];

const STRIKE_PREMIUM: Record<StrikeKey, number> = {
  "35": 0.06,
  "50": 0.11,
  "65": 0.19,
};

export function ProbOptionSchematic({ compact = false }: SchematicProps) {
  const [mode, setMode] = useState<ProbMode>("protected");
  const [strike, setStrike] = useState<StrikeKey>("50");
  const [tau, setTau] = useState<TauKey>("18");

  const entrySpot = 0.58;
  const k = Number(strike) / 100;
  const putPrem = STRIKE_PREMIUM[strike];
  const protectedCost = entrySpot + putPrem;
  const maxLossPct = Math.round(((protectedCost - k) / protectedCost) * 100);

  const tauHours = Number(tau);
  const timeFactor = tauHours <= 2 ? 0 : Math.min(1, Math.sqrt(tauHours / 48));

  const leveragePts = useMemo(() => {
    const pts: Array<{ p: number; x: number; y: number; lev: number }> = [];
    for (let i = 0; i <= 20; i++) {
      const p = i / 20;
      const lev = 1 + 4 * (4 * p * (1 - p)) * timeFactor;
      const x = 44 + p * 524;
      const y = 148 - ((lev - 1) / 4) * 116;
      pts.push({ p, x, y, lev });
    }
    return pts;
  }, [timeFactor]);

  const peakLev = 1 + 4 * timeFactor;

  const payoffCurve = useMemo(() => {
    const spotPts: string[] = [];
    const protPts: string[] = [];
    for (let i = 0; i <= 20; i++) {
      const p = i / 20;
      const x = 44 + p * 524;
      const spotVal = p;
      const protVal = Math.max(k, p) - putPrem;
      const clampedProt = Math.max(0, Math.min(1, protVal));
      spotPts.push(`${x.toFixed(1)},${(148 - spotVal * 116).toFixed(1)}`);
      protPts.push(`${x.toFixed(1)},${(148 - clampedProt * 116).toFixed(1)}`);
    }
    return { spot: spotPts.join(" "), prot: protPts.join(" ") };
  }, [k, putPrem]);

  const shellClass = compact
    ? "w-full overflow-hidden rounded-[var(--radius-sm)] bg-[var(--bg-canvas)] ring-1 ring-inset ring-[var(--border-hairline)]"
    : "w-full overflow-hidden rounded-[var(--radius-md)] bg-[var(--bg-surface)]";

  return (
    <div className={shellClass}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-4 py-2.5 font-mono text-[11px]">
        <span className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]">
          <span
            className="h-2 w-2 rounded-full bg-[var(--accent)]"
            aria-hidden="true"
          />
          PROBOPTION · SPARK $PREDICT DERIVATIVES
        </span>
        <span className="text-[10px] font-medium text-[var(--accent-deep)]">
          {mode === "protected"
            ? `Max Loss Capped · ${maxLossPct}%`
            : `Peak L_max = ${peakLev.toFixed(2)}×`}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border-hairline)] px-4 py-2.5">
        <ClipSegmentedTabs
          options={PROB_MODE_OPTIONS}
          value={mode}
          onChange={setMode}
          ariaLabel="Switch ProbOption derivative model"
          size="sm"
          variant="surface"
        />

        {mode === "protected" ? (
          <ClipSegmentedTabs
            options={STRIKE_OPTIONS}
            value={strike}
            onChange={setStrike}
            ariaLabel="Select protective Put floor strike"
            size="sm"
            variant="inverse"
          />
        ) : (
          <ClipSegmentedTabs
            options={TAU_OPTIONS}
            value={tau}
            onChange={setTau}
            ariaLabel="Select time remaining before resolution"
            size="sm"
            variant="inverse"
          />
        )}
      </div>

      <div className="px-3 pt-3 pb-2 sm:px-4">
        {mode === "protected" ? (
          <svg
            viewBox="0 0 600 176"
            className="block h-auto w-full"
            role="img"
            aria-label={`Bounded payoff comparison between Spot YES and Protected Bet with ${strike} cent Put floor`}
          >
            {[0, 0.5, 1].map((v) => {
              const y = 148 - v * 116;
              return (
                <g key={v}>
                  <line
                    x1="44"
                    y1={y}
                    x2="568"
                    y2={y}
                    stroke={v === 1 ? "rgba(29,78,216,0.35)" : "rgba(15,20,30,0.10)"}
                    strokeDasharray={v === 1 ? "4 3" : undefined}
                  />
                  <text
                    x="37"
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize="9"
                    fontFamily="var(--font-geist-mono), monospace"
                    fill="var(--ink-muted)"
                  >
                    ${v.toFixed(2)}
                  </text>
                </g>
              );
            })}

            {/* Ceiling note */}
            <text
              x="566"
              y="24"
              textAnchor="end"
              fontSize="8.5"
              fontFamily="var(--font-geist-mono), monospace"
              fill="var(--accent-deep)"
            >
              BOUNDED $1.00 CEILING (BVN err ≤ 1.2e-13)
            </text>

            {/* Floor marker */}
            <line
              x1="44"
              y1={148 - k * 116}
              x2={44 + k * 524}
              y2={148 - k * 116}
              stroke="rgba(19,111,58,0.45)"
              strokeDasharray="3 3"
            />

            {/* Spot YES line */}
            <polyline
              fill="none"
              stroke="var(--ink-muted)"
              strokeWidth="1.6"
              strokeDasharray="5 4"
              points={payoffCurve.spot}
            />

            {/* Protected Bet payoff line */}
            <polyline
              fill="none"
              stroke="var(--accent-solid)"
              strokeWidth="2.5"
              points={payoffCurve.prot}
            />

            {/* Strike dot */}
            <circle
              cx={44 + k * 524}
              cy={148 - Math.max(0, k - putPrem) * 116}
              r="4.5"
              fill="var(--status-positive-solid)"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />

            <text
              x="44"
              y="167"
              fontSize="9"
              fontFamily="var(--font-geist-mono), monospace"
              fill="var(--ink-muted)"
            >
              P = 0¢ (NO)
            </text>
            <text
              x="306"
              y="167"
              textAnchor="middle"
              fontSize="9"
              fontFamily="var(--font-geist-mono), monospace"
              fill="var(--ink-muted)"
            >
              Spot YES · Dashed  |  Protected (+{strike}¢ Put) · Cobalt
            </text>
            <text
              x="568"
              y="167"
              textAnchor="end"
              fontSize="9"
              fontFamily="var(--font-geist-mono), monospace"
              fill="var(--ink-muted)"
            >
              P = 100¢ (YES)
            </text>
          </svg>
        ) : (
          <svg
            viewBox="0 0 600 176"
            className="block h-auto w-full"
            role="img"
            aria-label={`Event Perps dynamic leverage compression envelope with ${tauHours} hours remaining`}
          >
            {[1, 2, 3, 4, 5].map((lev) => {
              const y = 148 - ((lev - 1) / 4) * 116;
              return (
                <g key={lev}>
                  <line
                    x1="44"
                    y1={y}
                    x2="568"
                    y2={y}
                    stroke={lev === 1 ? "rgba(180,83,9,0.45)" : "rgba(15,20,30,0.09)"}
                    strokeDasharray={lev === 5 ? "3 3" : undefined}
                  />
                  <text
                    x="37"
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize="9"
                    fontFamily="var(--font-geist-mono), monospace"
                    fill="var(--ink-muted)"
                  >
                    {lev}×
                  </text>
                </g>
              );
            })}

            <polygon
              fill="rgba(29, 78, 216, 0.08)"
              points={`44,148 ${leveragePts.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ")} 568,148`}
            />
            <polyline
              fill="none"
              stroke="var(--accent-solid)"
              strokeWidth="2.5"
              points={leveragePts.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ")}
            />

            <circle
              cx={leveragePts[10].x}
              cy={leveragePts[10].y}
              r="5"
              fill={tauHours <= 2 ? "var(--status-warning-solid)" : "var(--accent-solid)"}
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
            <text
              x={leveragePts[10].x}
              y={leveragePts[10].y - 10}
              textAnchor="middle"
              fontSize="9"
              fontWeight="600"
              fontFamily="var(--font-geist-mono), monospace"
              fill="var(--ink-primary)"
            >
              {peakLev.toFixed(2)}× @ 50¢
            </text>

            <text
              x="44"
              y="167"
              fontSize="9"
              fontFamily="var(--font-geist-mono), monospace"
              fill="var(--ink-muted)"
            >
              P = 0¢ (1×)
            </text>
            <text
              x="306"
              y="167"
              textAnchor="middle"
              fontSize="9"
              fontFamily="var(--font-geist-mono), monospace"
              fill="var(--ink-muted)"
            >
              L_max(P, τ) = 1 + 4·[4P(1-P)]·min(1, √(τ/48h)) · 0 ADL
            </text>
            <text
              x="568"
              y="167"
              textAnchor="end"
              fontSize="9"
              fontFamily="var(--font-geist-mono), monospace"
              fill="var(--ink-muted)"
            >
              P = 100¢ (1×)
            </text>
          </svg>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 px-4 py-2 font-mono text-[10.5px] text-[var(--ink-secondary)]">
        <span>
          {mode === "protected"
            ? `Spot 58¢ + ${strike}¢ Put (${(putPrem * 100).toFixed(0)}¢) · Physical oracle-free settlement`
            : tauHours <= 2
              ? "2h cutoff active: penalty-free TWAP auto-settlement (0 bad debt)"
              : "1:1 USDC vault reserve invariant · ±25 bps/hr clamped funding"}
        </span>
        <span className="tabular-nums text-[var(--accent-deep)]">
          $25 Beta Cap
        </span>
      </div>
    </div>
  );
}

/* ========================================================================== */
/*  3. SOLVELT — TAPSETTLE POS STATE MACHINE & LENSRUG RWA RISK ARC           */
/* ========================================================================== */

type SolVeltMode = "tapsettle" | "lensrug";
type FiatCode = "NGN" | "USD" | "EUR";
type TokenCase = "nvdax" | "clone";

const SOLVELT_MODE_OPTIONS: ReadonlyArray<SegmentedTabOption<SolVeltMode>> = [
  { value: "tapsettle", label: "TapSettle POS" },
  { value: "lensrug", label: "LensRug RWA X-Ray" },
];

const FIAT_OPTIONS: ReadonlyArray<SegmentedTabOption<FiatCode>> = [
  { value: "NGN", label: "₦ NGN" },
  { value: "USD", label: "$ USD" },
  { value: "EUR", label: "€ EUR" },
];

const TOKEN_CASE_OPTIONS: ReadonlyArray<SegmentedTabOption<TokenCase>> = [
  { value: "nvdax", label: "NVDAx · RWA" },
  { value: "clone", label: "Unverified Token" },
];

const POS_STEPS = [
  { key: "CREATED", note: "Merchant enters bill + FX spot quote" },
  { key: "QUOTED", note: "Worker calls Jupiter V2 / CoinGecko" },
  { key: "SIGNED", note: "MWA signTransactions (never blind send)" },
  { key: "SUBMITTED", note: "Proxy broadcasts tx & retains sig" },
  { key: "CONFIRMED", note: "meta.err === null confirmed on RPC" },
  { key: "PAID", note: "Post-minus-pre USDC Δ ≥ target · Soundbox" },
];

const FIAT_SAMPLE: Record<FiatCode, { bill: string; usdc: string }> = {
  NGN: { bill: "₦15,500", usdc: "10.00 USDC" },
  USD: { bill: "$10.00", usdc: "10.00 USDC" },
  EUR: { bill: "€9.25", usdc: "10.00 USDC" },
};

export function SolVeltSchematic({ compact = false }: SchematicProps) {
  const [mode, setMode] = useState<SolVeltMode>("tapsettle");
  const [fiat, setFiat] = useState<FiatCode>("NGN");
  const [stepIdx, setStepIdx] = useState<number>(5);
  const [tokenCase, setTokenCase] = useState<TokenCase>("nvdax");

  const shellClass = compact
    ? "w-full overflow-hidden rounded-[var(--radius-sm)] bg-[var(--bg-canvas)] ring-1 ring-inset ring-[var(--border-hairline)]"
    : "w-full overflow-hidden rounded-[var(--radius-md)] bg-[var(--bg-surface)]";

  const isRwa = tokenCase === "nvdax";
  const riskScore = isRwa ? 12 : 84;
  // 240° arc from 150° to 390°
  const r = 56;
  const cx = 100;
  const cy = 84;
  const startDeg = 150;
  const sweepDeg = 240;
  const activeSweep = (riskScore / 100) * sweepDeg;
  const polar = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };
  const arcPath = (sweep: number) => {
    const start = polar(startDeg);
    const end = polar(startDeg + sweep);
    const largeArc = sweep > 180 ? 1 : 0;
    return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  };

  return (
    <div className={shellClass}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-4 py-2.5 font-mono text-[11px]">
        <span className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]">
          <span
            className="h-2 w-2 rounded-full"
            style={{
              backgroundColor:
                mode === "lensrug"
                  ? isRwa
                    ? "var(--status-positive-solid)"
                    : "var(--status-danger-solid)"
                  : "var(--accent-solid)",
            }}
            aria-hidden="true"
          />
          SOLVELT · NATIVE ANDROID + EDGE PROXY
        </span>
        <span className="text-[10px] font-medium text-[var(--ink-muted)]">
          Zero API Keys in APK · v1.0.0 (b8)
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border-hairline)] px-4 py-2.5">
        <ClipSegmentedTabs
          options={SOLVELT_MODE_OPTIONS}
          value={mode}
          onChange={setMode}
          ariaLabel="Switch SolVelt module preview"
          size="sm"
          variant="surface"
        />

        {mode === "tapsettle" ? (
          <ClipSegmentedTabs
            options={FIAT_OPTIONS}
            value={fiat}
            onChange={setFiat}
            ariaLabel="Select merchant POS fiat currency"
            size="sm"
            variant="inverse"
          />
        ) : (
          <ClipSegmentedTabs
            options={TOKEN_CASE_OPTIONS}
            value={tokenCase}
            onChange={setTokenCase}
            ariaLabel="Select LensRug token profile"
            size="sm"
            variant="inverse"
          />
        )}
      </div>

      <BlurCrossfade contentKey={mode}>
        {mode === "tapsettle" ? (
          <div className="p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="font-mono text-sm font-semibold tabular-nums text-[var(--ink-primary)]">
                {FIAT_SAMPLE[fiat].bill}{" "}
                <span className="font-normal text-[var(--ink-muted)]">→</span>{" "}
                <span className="text-[var(--accent-deep)]">
                  {FIAT_SAMPLE[fiat].usdc}
                </span>
              </div>
              <span className="font-mono text-[10px] text-[var(--status-positive)]">
                {stepIdx === 5
                  ? `Soundbox: "Received ${FIAT_SAMPLE[fiat].bill}"`
                  : `Step ${stepIdx + 1} / 6`}
              </span>
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {POS_STEPS.map((st, idx) => {
                const active = idx === stepIdx;
                const completed = idx < stepIdx;
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setStepIdx(idx)}
                    className={`btn-press rounded-[var(--radius-xs)] border px-2 py-2 text-center font-mono text-[9.5px] font-semibold transition-colors ${
                      active
                        ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-deep)]"
                        : completed
                          ? "border-[var(--status-positive-border)] bg-[var(--status-positive-bg)] text-[var(--status-positive)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    {st.key}
                  </button>
                );
              })}
            </div>

            <p className="mt-3 text-xs text-[var(--ink-secondary)]">
              <span className="font-mono font-semibold text-[var(--ink-primary)]">
                {POS_STEPS[stepIdx].key}:
              </span>{" "}
              {POS_STEPS[stepIdx].note}
            </p>
          </div>
        ) : (
          <div className="grid items-center gap-4 p-4 sm:grid-cols-12">
            <div className="mx-auto sm:col-span-5">
              <svg
                viewBox="0 0 200 132"
                className="block h-auto w-[176px]"
                role="img"
                aria-label={`LensRug 240 degree risk gauge showing score ${riskScore} for ${isRwa ? "NVDAx Verified RWA" : "unverified token"}`}
              >
                <path
                  d={arcPath(sweepDeg)}
                  fill="none"
                  stroke="rgba(15, 20, 30, 0.12)"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d={arcPath(activeSweep)}
                  fill="none"
                  stroke={
                    isRwa
                      ? "var(--status-positive-solid)"
                      : "var(--status-danger-solid)"
                  }
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <text
                  x={cx}
                  y={cy - 2}
                  textAnchor="middle"
                  fontSize="26"
                  fontWeight="700"
                  fontFamily="var(--font-geist-mono), monospace"
                  fill="var(--ink-primary)"
                >
                  {riskScore}
                </text>
                <text
                  x={cx}
                  y={cy + 16}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="600"
                  fontFamily="var(--font-geist-mono), monospace"
                  fill={isRwa ? "var(--status-positive)" : "var(--status-danger)"}
                >
                  {isRwa ? "VERIFIED_RWA" : "HIGH RISK"}
                </text>
              </svg>
            </div>

            <div className="space-y-2 sm:col-span-7">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[var(--ink-muted)]">
                {isRwa
                  ? "6h KV RWA Whitelist Match (57 Tokens)"
                  : "Heuristic Forensic Signals Triggered"}
              </p>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                {isRwa
                  ? "Mint & Freeze authorities belong to a CoinGecko-verified regulated issuer. Explained clearly in plain English instead of triggering a false rug warning."
                  : "Flagged unverified mint authority, thin pool liquidity, high top-10 holder concentration, and anomalous wash-trade markers overlaid on Compose OHLCV."}
              </p>
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)]">
                  Slippage Cap: 100 bps
                </span>
                <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)]">
                  Data: CoinGecko / GeckoTerminal
                </span>
              </div>
            </div>
          </div>
        )}
      </BlurCrossfade>

      <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 px-4 py-2 font-mono text-[10.5px] text-[var(--ink-secondary)]">
        <span>
          {mode === "tapsettle"
            ? "Cluster-isolated MWA + HCE NFC + QR + RWA Auto-Sweep"
            : "CameraX + ML Kit OCR + Native Compose 24H/7D OHLCV"}
        </span>
        <span className="shrink-0 tabular-nums text-[var(--accent-deep)]">
          57 RWAs
        </span>
      </div>
    </div>
  );
}
