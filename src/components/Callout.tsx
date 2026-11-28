import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { DesignSystem } from "../styles/theme";
import { TimedAnimation } from "../types/storyboard";

interface CalloutProps {
  animation: TimedAnimation;
  theme: DesignSystem;
  index?: number;
}

export const Callout: React.FC<CalloutProps> = ({ animation, theme, index = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const startFrame = Math.round(animation.start * fps);
  const endFrame = Math.round((animation.start + animation.duration) * fps);

  if (frame < startFrame || frame > endFrame) {
    return null;
  }

  const localFrame = frame - startFrame;
  const remainFrames = endFrame - frame;

  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 16, stiffness: 150, mass: 0.7 },
  });

  const exit = interpolate(remainFrames, [0, 8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const visibility = Math.min(enter, exit);
  const accentColor = animation.color || theme.accent;

  // Default normalized coordinates (0..100%) when not explicitly set
  const defaultPositions = [
    { x: 26, y: 36, w: 28, h: 28 },
    { x: 62, y: 42, w: 26, h: 26 },
    { x: 45, y: 65, w: 30, h: 22 },
  ];
  const fallback = defaultPositions[index % defaultPositions.length];
  const x = animation.x ?? fallback.x;
  const y = animation.y ?? fallback.y;
  const w = animation.w ?? fallback.w;
  const h = animation.h ?? fallback.h;

  const labelRightSide = x < 55;
  const pulse = 0.5 + 0.5 * Math.sin((localFrame / fps) * Math.PI * 3);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        opacity: visibility,
      }}
    >
      {/* Target Bounding Reticle */}
      {(animation.type === "highlight" || animation.type === "zoom" || animation.type === "pulse") && (
        <div
          style={{
            position: "absolute",
            left: `${x - w / 2}%`,
            top: `${y - h / 2}%`,
            width: `${w}%`,
            height: `${h}%`,
            border: `2.5px solid ${accentColor}`,
            borderRadius: theme.radius,
            boxShadow: `0 0 ${16 + pulse * 14}px ${accentColor}66, inset 0 0 18px ${accentColor}22`,
            transform: `scale(${0.94 + 0.06 * enter})`,
          }}
        >
          {/* Corner HUD ticks */}
          <div
            style={{
              position: "absolute",
              top: -6,
              left: 12,
              background: theme.bg2,
              padding: "1px 8px",
              fontFamily: theme.fontMono,
              fontSize: 11,
              fontWeight: 700,
              color: accentColor,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              border: `1px solid ${accentColor}`,
            }}
          >
            {animation.target || `TARGET 0${index + 1}`}
          </div>
        </div>
      )}

      {/* SVG Leader Line & Arrow */}
      <svg
        viewBox="0 0 1000 600"
        preserveAspectRatio="none"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      >
        <defs>
          <marker
            id={`arrow-${index}`}
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="4"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L8,4 L0,8 Z" fill={accentColor} />
          </marker>
        </defs>
        <polyline
          fill="none"
          stroke={accentColor}
          strokeWidth="2.5"
          strokeDasharray="240"
          strokeDashoffset={(1 - enter) * 240}
          markerStart={`url(#arrow-${index})`}
          points={
            labelRightSide
              ? `${x * 10},${y * 6} ${(x + 8) * 10},${Math.max(12, y - 10) * 6} ${(x + 17) * 10},${Math.max(12, y - 10) * 6}`
              : `${x * 10},${y * 6} ${(x - 8) * 10},${Math.max(12, y - 10) * 6} ${(x - 17) * 10},${Math.max(12, y - 10) * 6}`
          }
        />
        <circle cx={x * 10} cy={y * 6} r={5 + pulse * 3} fill={accentColor} />
      </svg>

      {/* Callout Card Badge */}
      {(animation.text || animation.target) && (
        <div
          style={{
            position: "absolute",
            left: labelRightSide ? `${Math.min(72, x + 17)}%` : `${Math.max(4, x - 38)}%`,
            top: `${Math.max(8, y - 14)}%`,
            minWidth: 220,
            maxWidth: 340,
            background: theme.surfaceElevated,
            border: `2px solid ${accentColor}`,
            borderRadius: theme.radius,
            padding: "12px 16px",
            boxShadow: "0 16px 38px rgba(0,0,0,0.42)",
            transform: `translateY(${(1 - enter) * 10}px)`,
          }}
        >
          <div
            style={{
              fontFamily: theme.fontMono,
              fontSize: 11,
              fontWeight: 700,
              color: accentColor,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              marginBottom: 4,
            }}
          >
            {animation.type.toUpperCase()} · {animation.target || `SPEC #${index + 1}`}
          </div>
          <div
            style={{
              fontFamily: theme.fontDisplay,
              fontSize: 18,
              fontWeight: 700,
              color: theme.ink,
              lineHeight: 1.25,
            }}
          >
            {animation.text || animation.target}
          </div>
          {animation.subtext && (
            <div
              style={{
                marginTop: 4,
                fontFamily: theme.fontBody,
                fontSize: 13,
                color: theme.muted,
                lineHeight: 1.35,
              }}
            >
              {animation.subtext}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
