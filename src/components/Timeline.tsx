import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { DesignSystem } from "../styles/theme";
import { RoadmapMilestone } from "../types/storyboard";

interface TimelineProps {
  milestones: RoadmapMilestone[];
  theme: DesignSystem;
}

export const Timeline: React.FC<TimelineProps> = ({ milestones, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const lineProgress = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 22, stiffness: 90 },
  });

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      {/* Horizontal Backbone Line */}
      <div
        style={{
          position: "relative",
          height: 4,
          background: theme.border,
          margin: "0 40px 32px 40px",
          borderRadius: 99,
        }}
      >
        <div
          style={{
            width: `${lineProgress * 100}%`,
            height: "100%",
            background: theme.accent,
            borderRadius: 99,
          }}
        />
      </div>

      {/* Milestone Cards Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${Math.max(1, milestones.length)}, 1fr)`,
          gap: 22,
        }}
      >
        {milestones.map((ms, idx) => {
          const cardEnter = spring({
            frame: Math.max(0, frame - 10 - idx * 7),
            fps,
            config: { damping: 17, stiffness: 120 },
          });

          const statusColor =
            ms.status === "completed"
              ? theme.success
              : ms.status === "current"
              ? theme.accent
              : theme.muted;

          const isCurrent = ms.status === "current";

          return (
            <div
              key={idx}
              style={{
                background: isCurrent ? theme.surfaceElevated : theme.surface,
                border: `${isCurrent ? 2.5 : 1.5}px solid ${
                  isCurrent ? theme.accent : theme.border
                }`,
                borderRadius: theme.radius,
                padding: "22px 22px",
                opacity: cardEnter,
                transform: `translateY(${(1 - cardEnter) * 20}px)`,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                minHeight: 280,
              }}
            >
              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 12,
                  }}
                >
                  <span
                    style={{
                      fontFamily: theme.fontMono,
                      fontSize: 12,
                      fontWeight: 800,
                      color: statusColor,
                      letterSpacing: "0.08em",
                    }}
                  >
                    {ms.phase}
                  </span>
                  <span
                    style={{
                      fontFamily: theme.fontMono,
                      fontSize: 11,
                      padding: "3px 10px",
                      borderRadius: 99,
                      border: `1px solid ${statusColor}`,
                      color: statusColor,
                      textTransform: "uppercase",
                      fontWeight: 700,
                    }}
                  >
                    {ms.status}
                  </span>
                </div>

                <div
                  style={{
                    fontFamily: theme.fontDisplay,
                    fontSize: 23,
                    fontWeight: 800,
                    color: theme.ink,
                    marginBottom: 6,
                  }}
                >
                  {ms.title}
                </div>

                <div
                  style={{
                    fontFamily: theme.fontMono,
                    fontSize: 12,
                    color: theme.muted,
                    marginBottom: 16,
                  }}
                >
                  TARGET: {ms.date}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {ms.deliverables.map((d, j) => (
                    <div
                      key={j}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        fontSize: 14,
                        color: theme.ink,
                      }}
                    >
                      <span style={{ color: statusColor, fontWeight: 700 }}>
                        {ms.status === "completed" ? "✓" : ms.status === "current" ? "▶" : "○"}
                      </span>
                      <span>{d}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
