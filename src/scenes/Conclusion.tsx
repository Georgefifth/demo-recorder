import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { DesignSystem } from "../styles/theme";
import { SceneConfig } from "../types/storyboard";
import { AnimatedText } from "../components/AnimatedText";
import { SceneShell } from "../components/SceneShell";

interface SceneProps {
  scene: SceneConfig;
  theme: DesignSystem;
  projectName: string;
  sceneIndex?: number;
  totalScenes?: number;
}

export const ConclusionScene: React.FC<SceneProps> = ({
  scene,
  theme,
  projectName,
  sceneIndex = 0,
  totalScenes = 1,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const badges = scene.badges || [
    "DETERMINISTIC ARCHITECTURE",
    "FACT-VALIDATED TELEMETRY",
    "REPRODUCIBLE PIPELINE",
  ];

  return (
    <SceneShell
      theme={theme}
      kicker={scene.kicker || "SUMMARY & IMPACT"}
      title={scene.title}
      subtitle={scene.subtitle}
      sceneIndex={sceneIndex}
      totalScenes={totalScenes}
      projectName={projectName}
      footer={scene.footer}
    >
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 32,
        }}
      >
        <div
          style={{
            padding: "26px 32px",
            background: theme.surfaceElevated,
            border: `2px solid ${theme.accent}`,
            borderRadius: theme.radius,
            maxWidth: 1180,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 24,
          }}
        >
          <div>
            <div
              style={{
                fontFamily: theme.fontMono,
                fontSize: 12,
                fontWeight: 700,
                color: theme.accent,
                letterSpacing: "0.1em",
                marginBottom: 8,
              }}
            >
              VERIFIED PROTOTYPE BASELINE
            </div>
            <AnimatedText
              text={
                scene.subtitle ||
                "Reproducible hardware-in-the-loop architecture ready for Milestone 3."
              }
              theme={theme}
              delayFrames={6}
              fontSize={26}
              fontWeight={700}
              mode="words"
            />
          </div>
          <div
            style={{
              padding: "10px 18px",
              borderRadius: 99,
              background: theme.accentSoft,
              border: `1.5px solid ${theme.accent}`,
              fontFamily: theme.fontMono,
              fontSize: 13,
              fontWeight: 800,
              color: theme.accent,
              whiteSpace: "nowrap",
            }}
          >
            ● QA & FACT CHECK PASSED
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${Math.min(4, Math.max(1, badges.length))}, 1fr)`,
            gap: 20,
          }}
        >
          {badges.map((b, idx) => {
            const cardEnter = spring({
              frame: Math.max(0, frame - 12 - idx * 6),
              fps,
              config: { damping: 18, stiffness: 120 },
            });
            const [head, body] = b.includes("::") ? b.split("::") : [`PILLAR 0${idx + 1}`, b];
            return (
              <div
                key={idx}
                style={{
                  padding: "20px 22px",
                  background: theme.surface,
                  border: `1.5px solid ${theme.border}`,
                  borderTop: `4px solid ${theme.accent}`,
                  borderRadius: theme.radius,
                  opacity: cardEnter,
                  transform: `translateY(${(1 - cardEnter) * 16}px)`,
                }}
              >
                <div
                  style={{
                    fontFamily: theme.fontMono,
                    fontSize: 12,
                    fontWeight: 700,
                    color: theme.accent,
                    marginBottom: 8,
                    letterSpacing: "0.08em",
                  }}
                >
                  {head}
                </div>
                <div
                  style={{
                    fontFamily: theme.fontDisplay,
                    fontSize: 20,
                    fontWeight: 700,
                    color: theme.ink,
                    lineHeight: 1.3,
                  }}
                >
                  {body}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </SceneShell>
  );
};
