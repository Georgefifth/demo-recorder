import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { DesignSystem } from "../styles/theme";
import { TimedAnimation, ValidationMetric } from "../types/storyboard";

interface DataChartProps {
  metrics: ValidationMetric[];
  limitations?: string[];
  animations?: TimedAnimation[];
  theme: DesignSystem;
}

export const DataChart: React.FC<DataChartProps> = ({
  metrics,
  limitations = [],
  animations = [],
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: limitations.length > 0 ? "1.55fr 1fr" : "1fr",
        gap: 28,
        width: "100%",
        height: "100%",
        alignItems: "stretch",
      }}
    >
      {/* Left: Animated Telemetry & Benchmark Bars */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: 16,
          background: theme.surface,
          border: `1.5px solid ${theme.border}`,
          borderRadius: theme.radius,
          padding: "24px 28px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontFamily: theme.fontMono,
            fontSize: 12,
            color: theme.muted,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          <span>EMPIRICAL BENCHMARK TELEMETRY</span>
          <span style={{ color: theme.success }}>● VERIFIED DATA ONLY</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20, flex: 1, justifyContent: "center" }}>
          {metrics.map((m, idx) => {
            const grow = spring({
              frame: Math.max(0, frame - 8 - idx * 6),
              fps,
              config: { damping: 18, stiffness: 100 },
            });

            const activeAnim = animations.find(
              (a) =>
                (a.target === m.id || a.target === m.label) &&
                currentSec >= a.start &&
                currentSec <= a.start + a.duration
            );

            const isPct = m.unit.trim() === "%";
            const maxVal = isPct
              ? 100
              : Math.max(m.value, m.baseline || 0, m.target || 0, 1) * 1.18;
            const fillPct = Math.min(100, (m.value / maxVal) * 100) * grow;
            const basePct = m.baseline ? Math.min(100, (m.baseline / maxVal) * 100) : null;
            const dispValue = (m.value * grow).toFixed(
              Number.isInteger(m.value) ? 0 : 1
            );

            const statusColor =
              m.status === "verified"
                ? theme.success
                : m.status === "in_progress"
                ? theme.warning
                : theme.danger;

            return (
              <div
                key={idx}
                style={{
                  padding: "12px 16px",
                  borderRadius: Math.max(6, theme.radius - 4),
                  background: activeAnim ? theme.accentSoft : "transparent",
                  border: activeAnim
                    ? `1.5px solid ${theme.accent}`
                    : `1px solid transparent`,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    marginBottom: 8,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span
                      style={{
                        fontFamily: theme.fontDisplay,
                        fontSize: 20,
                        fontWeight: 700,
                        color: theme.ink,
                      }}
                    >
                      {m.label}
                    </span>
                    <span
                      style={{
                        fontFamily: theme.fontMono,
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: 99,
                        color: statusColor,
                        border: `1px solid ${statusColor}`,
                        textTransform: "uppercase",
                      }}
                    >
                      {m.status.replace("_", " ")}
                    </span>
                  </div>

                  <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                    <span
                      style={{
                        fontFamily: theme.fontMono,
                        fontSize: 28,
                        fontWeight: 800,
                        color: theme.accent,
                      }}
                    >
                      {dispValue}
                      {m.unit}
                    </span>
                    {m.baseline !== undefined && (
                      <span
                        style={{
                          fontFamily: theme.fontMono,
                          fontSize: 13,
                          color: theme.muted,
                        }}
                      >
                        vs {m.baseline}
                        {m.unit} baseline
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress Bar Track */}
                <div
                  style={{
                    position: "relative",
                    height: 14,
                    background: "rgba(148, 163, 184, 0.16)",
                    borderRadius: 99,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${fillPct}%`,
                      height: "100%",
                      background: `linear-gradient(90deg, ${theme.accent}, ${theme.secondary})`,
                      borderRadius: 99,
                    }}
                  />
                  {basePct !== null && (
                    <div
                      style={{
                        position: "absolute",
                        left: `${basePct}%`,
                        top: 0,
                        bottom: 0,
                        width: 3,
                        background: theme.warning,
                      }}
                    />
                  )}
                </div>

                {m.note && (
                  <div
                    style={{
                      marginTop: 6,
                      fontSize: 13,
                      color: theme.muted,
                    }}
                  >
                    {m.note}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Engineering Constraints & Unverified Scope Boundaries */}
      {limitations.length > 0 && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: theme.surfaceElevated,
            border: `1.5px solid ${theme.border}`,
            borderRadius: theme.radius,
            padding: "24px 26px",
          }}
        >
          <div>
            <div
              style={{
                fontFamily: theme.fontMono,
                fontSize: 12,
                fontWeight: 700,
                color: theme.warning,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                marginBottom: 14,
              }}
            >
              ⚠ SCOPE BOUNDARIES & UNVERIFIED ITEMS
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {limitations.map((lim, idx) => {
                const itemEnter = spring({
                  frame: Math.max(0, frame - 16 - idx * 6),
                  fps,
                  config: { damping: 18, stiffness: 120 },
                });
                return (
                  <div
                    key={idx}
                    style={{
                      padding: "14px 16px",
                      borderRadius: Math.max(6, theme.radius - 4),
                      background: theme.surface,
                      borderLeft: `4px solid ${theme.warning}`,
                      opacity: itemEnter,
                      transform: `translateX(${(1 - itemEnter) * 16}px)`,
                      fontSize: 15,
                      lineHeight: 1.4,
                      color: theme.ink,
                    }}
                  >
                    {lim}
                  </div>
                );
              })}
            </div>
          </div>

          <div
            style={{
              fontFamily: theme.fontMono,
              fontSize: 11,
              color: theme.muted,
              borderTop: `1px solid ${theme.border}`,
              paddingTop: 12,
            }}
          >
            FACT-VALIDATED AGAINST PROJECT/FACTS.JSON
          </div>
        </div>
      )}
    </div>
  );
};
