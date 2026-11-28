import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { DesignSystem } from "../styles/theme";

interface SceneShellProps {
  theme: DesignSystem;
  kicker?: string;
  title: string;
  subtitle?: string;
  sceneIndex?: number;
  totalScenes?: number;
  projectName?: string;
  footer?: string;
  children: React.ReactNode;
  compactHeader?: boolean;
}

export const SceneShell: React.FC<SceneShellProps> = ({
  theme,
  kicker,
  title,
  subtitle,
  sceneIndex = 0,
  totalScenes = 1,
  projectName = "TECHNICAL PRESENTATION",
  footer,
  children,
  compactHeader = false,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 20, stiffness: 120, mass: 0.8 },
  });

  const exitOpacity = interpolate(
    frame,
    [Math.max(0, durationInFrames - 8), durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const progress = interpolate(frame, [0, durationInFrames], [0, 100], {
    extrapolateRight: "clamp",
  });

  const isBrutal = theme.name === "neo-brutal";

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(1300px 700px at 15% 5%, ${theme.accentSoft}, transparent 60%), linear-gradient(160deg, ${theme.bg1} 0%, ${theme.bg2} 100%)`,
        color: theme.ink,
        fontFamily: theme.fontBody,
        overflow: "hidden",
        opacity: exitOpacity,
      }}
    >
      {/* Engineering Grid Overlay */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `linear-gradient(to right, ${theme.gridColor} 1px, transparent 1px), linear-gradient(to bottom, ${theme.gridColor} 1px, transparent 1px)`,
          backgroundSize: "64px 64px",
          pointerEvents: "none",
        }}
      />

      {/* Top Engineering Telemetry Bar */}
      <div
        style={{
          position: "absolute",
          top: 32,
          left: 72,
          right: 72,
          height: 36,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: `1px solid ${theme.border}`,
          paddingBottom: 12,
          fontFamily: theme.fontMono,
          fontSize: 13,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          color: theme.muted,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              backgroundColor: theme.accent,
              boxShadow: `0 0 10px ${theme.accent}`,
            }}
          />
          <span style={{ color: theme.ink, fontWeight: 700 }}>{projectName}</span>
          {kicker && (
            <>
              <span style={{ opacity: 0.4 }}>/</span>
              <span style={{ color: theme.accent, fontWeight: 600 }}>{kicker}</span>
            </>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <span>
            SCENE {String(sceneIndex + 1).padStart(2, "0")}/{String(totalScenes).padStart(2, "0")}
          </span>
          <span>T+{((frame / fps)).toFixed(1)}S</span>
        </div>
      </div>

      {/* Header Zone */}
      <div
        style={{
          position: "absolute",
          top: 84,
          left: 72,
          right: 72,
          transform: `translateY(${(1 - enter) * 18}px)`,
          opacity: enter,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 32,
        }}
      >
        <div>
          <h1
            style={{
              margin: 0,
              fontFamily: theme.fontDisplay,
              fontSize: compactHeader ? 40 : 48,
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: "-0.025em",
              color: theme.ink,
            }}
          >
            {title}
          </h1>
          {subtitle && (
            <p
              style={{
                margin: "8px 0 0 0",
                fontSize: 20,
                lineHeight: 1.4,
                color: theme.muted,
                maxWidth: 980,
              }}
            >
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Main Content Stage (Leaves bottom 130px safe for captions) */}
      <div
        style={{
          position: "absolute",
          top: compactHeader ? 164 : subtitle ? 192 : 158,
          left: 72,
          right: 72,
          bottom: 124,
          display: "flex",
          flexDirection: "column",
        }}
      >
        {children}
      </div>

      {/* Footer / Progress Line */}
      <div
        style={{
          position: "absolute",
          bottom: 24,
          left: 72,
          right: 72,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontFamily: theme.fontMono,
          fontSize: 12,
          color: theme.muted,
        }}
      >
        <span>{footer || "DETERMINISTIC TECHNICAL RENDER · 1080P30"}</span>
        <div
          style={{
            width: 220,
            height: isBrutal ? 6 : 3,
            background: theme.border,
            borderRadius: 99,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${progress}%`,
              height: "100%",
              background: theme.accent,
            }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};
