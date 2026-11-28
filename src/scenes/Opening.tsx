import React from "react";
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { DesignSystem } from "../styles/theme";
import { SceneConfig } from "../types/storyboard";
import { AnimatedText } from "../components/AnimatedText";
import { Callout } from "../components/Callout";
import { SceneShell } from "../components/SceneShell";

interface SceneProps {
  scene: SceneConfig;
  theme: DesignSystem;
  projectName: string;
  sceneIndex?: number;
  totalScenes?: number;
}

export const OpeningScene: React.FC<SceneProps> = ({
  scene,
  theme,
  projectName,
  sceneIndex = 0,
  totalScenes = 1,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const emblemScale = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 16, stiffness: 110 },
  });

  const ringRotate = interpolate(frame, [0, 300], [0, 45]);
  const primaryImage = (scene.assets || []).find((a) => /\.(png|jpe?g|svg|webp)$/i.test(a));

  return (
    <SceneShell
      theme={theme}
      kicker={scene.kicker || "TECHNICAL PRESENTATION"}
      title={scene.title}
      subtitle={scene.subtitle}
      sceneIndex={sceneIndex}
      totalScenes={totalScenes}
      projectName={projectName}
      footer={scene.footer}
    >
      <div
        style={{
          position: "relative",
          flex: 1,
          display: "grid",
          gridTemplateColumns: "1.15fr 1fr",
          gap: 36,
          alignItems: "center",
        }}
      >
        {/* Left: Core Positioning & Key Technical Badges */}
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div
            style={{
              padding: "24px 28px",
              background: theme.surface,
              borderLeft: `4px solid ${theme.accent}`,
              borderRadius: theme.radius,
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div
              style={{
                fontFamily: theme.fontMono,
                fontSize: 12,
                fontWeight: 700,
                color: theme.accent,
                letterSpacing: "0.1em",
              }}
            >
              CORE ENGINEERING OBJECTIVE
            </div>
            <AnimatedText
              text={
                scene.subtitle ||
                "Eliminate open-loop thermal drift with deterministic sub-micron feedback."
              }
              theme={theme}
              delayFrames={6}
              fontSize={26}
              fontWeight={700}
              mode="words"
            />
          </div>

          {scene.badges && scene.badges.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              {scene.badges.map((badge, idx) => {
                const bEnter = spring({
                  frame: Math.max(0, frame - 14 - idx * 5),
                  fps,
                  config: { damping: 18, stiffness: 130 },
                });
                return (
                  <div
                    key={idx}
                    style={{
                      padding: "10px 18px",
                      background: theme.surfaceElevated,
                      border: `1.5px solid ${theme.accent}`,
                      borderRadius: theme.badgeRadius,
                      fontFamily: theme.fontMono,
                      fontSize: 13,
                      fontWeight: 700,
                      color: theme.accent,
                      opacity: bEnter,
                      transform: `translateY(${(1 - bEnter) * 12}px)`,
                    }}
                  >
                    {badge}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Visual Focal Object (Asset SVG/Image or Parametric CAD Core) */}
        <div
          style={{
            position: "relative",
            height: "100%",
            minHeight: 340,
            background: theme.surface,
            border: `1.5px solid ${theme.border}`,
            borderRadius: theme.radius,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            transform: `scale(${0.92 + 0.08 * emblemScale})`,
            opacity: emblemScale,
          }}
        >
          {primaryImage ? (
            <Img
              src={staticFile(primaryImage)}
              style={{
                maxWidth: "88%",
                maxHeight: "88%",
                objectFit: "contain",
              }}
            />
          ) : (
            <svg viewBox="0 0 420 340" style={{ width: "86%", height: "86%" }}>
              <g transform="translate(210, 170)">
                <circle
                  r={125}
                  fill="none"
                  stroke={theme.border}
                  strokeWidth={1.5}
                  strokeDasharray="8 6"
                  transform={`rotate(${ringRotate})`}
                />
                <circle
                  r={94}
                  fill="none"
                  stroke={theme.accent}
                  strokeWidth={2}
                  strokeDasharray="18 10"
                  transform={`rotate(${-ringRotate * 1.3})`}
                />
                <polygon
                  points="0,-68 62,-34 62,34 0,68 -62,34 -62,-34"
                  fill={theme.surfaceElevated}
                  stroke={theme.accent}
                  strokeWidth={2.5}
                />
                <polygon
                  points="0,-38 35,-19 35,19 0,38 -35,19 -35,-19"
                  fill={theme.accentSoft}
                  stroke={theme.secondary}
                  strokeWidth={1.8}
                />
                <circle r={8} fill={theme.accent} />
              </g>
            </svg>
          )}

          {(scene.animations || []).map((anim, idx) => (
            <Callout key={idx} animation={anim} theme={theme} index={idx} />
          ))}
        </div>
      </div>
    </SceneShell>
  );
};
