import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { DesignSystem } from "../styles/theme";
import { ExplodedPart, TimedAnimation } from "../types/storyboard";

interface ExplodedViewProps {
  parts: ExplodedPart[];
  animations?: TimedAnimation[];
  theme: DesignSystem;
}

export const ExplodedView: React.FC<ExplodedViewProps> = ({
  parts,
  animations = [],
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;

  // Determine explosion progress: starts compact for 0.6s, then smoothly separates layers
  const explodeAnim = animations.find((a) => a.type === "explode");
  const explodeStartFrame = explodeAnim ? Math.round(explodeAnim.start * fps) : 14;

  const explodeFactor = spring({
    frame: Math.max(0, frame - explodeStartFrame),
    fps,
    config: { damping: 17, stiffness: 90, mass: 0.9 },
  });

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      {/* Left/Center Isometric Exploded Assembly SVG */}
      <svg
        viewBox="0 0 1400 560"
        style={{ width: "100%", height: "100%", overflow: "visible" }}
      >
        <defs>
          <linearGradient id="iso-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.accent} stopOpacity="0.28" />
            <stop offset="100%" stopColor={theme.secondary} stopOpacity="0.06" />
          </linearGradient>
        </defs>

        {/* Central Alignment Axis Line */}
        <line
          x1={460}
          y1={40}
          x2={460}
          y2={520}
          stroke={theme.accent}
          strokeWidth={1.5}
          strokeDasharray="6 6"
          opacity={0.4 + 0.4 * explodeFactor}
        />

        {parts.map((part, idx) => {
          const baseCenterY = 275;
          const compactOffset = (idx - (parts.length - 1) / 2) * 26;
          const explodedOffset = (part.layer ?? idx - (parts.length - 1) / 2) * 92;
          const currentY =
            baseCenterY +
            interpolate(explodeFactor, [0, 1], [compactOffset, explodedOffset]);
          const currentX =
            460 + interpolate(explodeFactor, [0, 1], [0, part.offsetX || 0]);

          const activeAnim = animations.find(
            (a) =>
              (a.target === part.id || a.target === part.name) &&
              currentSec >= a.start &&
              currentSec <= a.start + a.duration
          );

          const isHighlighted = Boolean(activeAnim);
          const partColor = part.color || (isHighlighted ? theme.accent : theme.border);
          const specCardY = 85 + idx * 108;
          const specCardX = 830;

          const cardEnter = spring({
            frame: Math.max(0, frame - 18 - idx * 6),
            fps,
            config: { damping: 18, stiffness: 120 },
          });

          return (
            <g key={part.id}>
              {/* Isometric Plate / Module */}
              <g
                transform={`translate(${currentX}, ${currentY}) scale(${
                  isHighlighted ? 1.045 : 1
                })`}
              >
                {/* Drop shadow polygon */}
                <polygon
                  points="0,-46 210,-10 0,28 -210,-10"
                  fill="rgba(0,0,0,0.35)"
                  transform="translate(0, 14)"
                />
                {/* Module thickness side walls */}
                <polygon
                  points="-210,-10 0,28 0,46 -210,8"
                  fill={theme.surface}
                  stroke={isHighlighted ? theme.accent : partColor}
                  strokeWidth={1.5}
                />
                <polygon
                  points="210,-10 0,28 0,46 210,8"
                  fill={theme.surfaceElevated}
                  stroke={isHighlighted ? theme.accent : partColor}
                  strokeWidth={1.5}
                />
                {/* Top isometric face */}
                <polygon
                  points="0,-46 210,-10 0,28 -210,-10"
                  fill={isHighlighted ? "url(#iso-grad)" : theme.surfaceElevated}
                  stroke={isHighlighted ? theme.accent : partColor}
                  strokeWidth={isHighlighted ? 3 : 1.8}
                />
                {/* Internal technical circuit/mechanical detail */}
                <polygon
                  points="0,-30 135,-7 0,16 -135,-7"
                  fill="none"
                  stroke={isHighlighted ? theme.accent : theme.muted}
                  strokeWidth={1}
                  strokeDasharray="4 4"
                  opacity={0.65}
                />
                <circle
                  cx={0}
                  cy={-9}
                  r={isHighlighted ? 7 : 4.5}
                  fill={isHighlighted ? theme.accent : theme.secondary}
                />
                <text
                  x={0}
                  y={-2}
                  textAnchor="middle"
                  fill={theme.ink}
                  fontFamily={theme.fontMono}
                  fontSize={12}
                  fontWeight={700}
                >
                  {part.name.toUpperCase()}
                </text>
              </g>

              {/* Animated Leader Line from Exploded Module to Right Spec Panel */}
              <g opacity={explodeFactor * cardEnter}>
                <polyline
                  fill="none"
                  stroke={isHighlighted ? theme.accent : theme.border}
                  strokeWidth={isHighlighted ? 2.8 : 1.5}
                  points={`${currentX + 195},${currentY - 6} ${specCardX - 45},${specCardY + 38} ${specCardX},${specCardY + 38}`}
                />
                <circle
                  cx={currentX + 195}
                  cy={currentY - 6}
                  r={4.5}
                  fill={isHighlighted ? theme.accent : theme.muted}
                />
              </g>

              {/* Right-hand Component Specification Card */}
              <g
                transform={`translate(${specCardX}, ${specCardY})`}
                opacity={cardEnter}
              >
                <rect
                  x={0}
                  y={0}
                  width={510}
                  height={84}
                  rx={theme.radius}
                  fill={theme.surfaceElevated}
                  stroke={isHighlighted ? theme.accent : theme.border}
                  strokeWidth={isHighlighted ? 2.8 : 1.4}
                />
                <rect
                  x={0}
                  y={0}
                  width={6}
                  height={84}
                  rx={3}
                  fill={isHighlighted ? theme.accent : theme.muted}
                />
                <text
                  x={22}
                  y={24}
                  fill={isHighlighted ? theme.accent : theme.muted}
                  fontFamily={theme.fontMono}
                  fontSize={11}
                  fontWeight={700}
                  letterSpacing="0.08em"
                >
                  LAYER 0{idx + 1} · {part.spec}
                </text>
                <text
                  x={22}
                  y={48}
                  fill={theme.ink}
                  fontFamily={theme.fontDisplay}
                  fontSize={19}
                  fontWeight={700}
                >
                  {part.name}
                </text>
                <text
                  x={22}
                  y={69}
                  fill={theme.muted}
                  fontFamily={theme.fontBody}
                  fontSize={13}
                >
                  {activeAnim?.text || part.role}
                </text>
                {isHighlighted && (
                  <g transform="translate(405, 14)">
                    <rect
                      x={0}
                      y={0}
                      width={90}
                      height={22}
                      rx={99}
                      fill={theme.accentSoft}
                      stroke={theme.accent}
                      strokeWidth={1}
                    />
                    <text
                      x={45}
                      y={15}
                      textAnchor="middle"
                      fill={theme.accent}
                      fontFamily={theme.fontMono}
                      fontSize={10}
                      fontWeight={800}
                    >
                      ACTIVE FOCUS
                    </text>
                  </g>
                )}
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
