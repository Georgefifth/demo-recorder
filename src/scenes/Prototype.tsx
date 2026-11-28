import React from "react";
import {
  Img,
  Loop,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { DesignSystem } from "../styles/theme";
import { SceneConfig } from "../types/storyboard";
import { Callout } from "../components/Callout";
import { SceneShell } from "../components/SceneShell";

interface SceneProps {
  scene: SceneConfig;
  theme: DesignSystem;
  projectName: string;
  sceneIndex?: number;
  totalScenes?: number;
}

export const PrototypeScene: React.FC<SceneProps> = ({
  scene,
  theme,
  projectName,
  sceneIndex = 0,
  totalScenes = 1,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const currentSec = frame / fps;

  const assets = scene.assets || [];
  const videoAsset = assets.find((a) => /\.(mp4|webm|mov)$/i.test(a));
  const imageAsset = assets.find((a) => /\.(png|jpe?g|svg|webp)$/i.test(a));

  // Check if there is an active zoom animation on the prototype viewport
  const activeZoom = (scene.animations || []).find(
    (a) =>
      a.type === "zoom" &&
      currentSec >= a.start &&
      currentSec <= a.start + a.duration
  );

  const zoomProgress = activeZoom
    ? spring({
        frame: Math.max(0, frame - Math.round(activeZoom.start * fps)),
        fps,
        config: { damping: 20, stiffness: 110 },
      })
    : 0;

  const scale = interpolate(zoomProgress, [0, 1], [1, 1.38]);
  const originX = activeZoom?.x ?? 50;
  const originY = activeZoom?.y ?? 50;

  const animations = scene.animations || [];

  return (
    <SceneShell
      theme={theme}
      kicker={scene.kicker || "PROTOTYPE DEMONSTRATION"}
      title={scene.title}
      subtitle={scene.subtitle}
      sceneIndex={sceneIndex}
      totalScenes={totalScenes}
      projectName={projectName}
      footer={scene.footer}
      compactHeader
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: animations.length > 0 ? "1.65fr 0.75fr" : "1fr",
          gap: 24,
          width: "100%",
          height: "100%",
        }}
      >
        {/* Main Prototype Footage / Hardware Viewport with Timed Callouts */}
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            background: "#04070E",
            border: `2px solid ${theme.border}`,
            borderRadius: theme.radius,
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transform: `scale(${scale})`,
              transformOrigin: `${originX}% ${originY}%`,
            }}
          >
            {videoAsset ? (
              <Loop durationInFrames={Math.max(90, durationInFrames)}>
                <OffthreadVideo
                  src={staticFile(videoAsset)}
                  muted
                  style={{ width: "100%", height: "100%", objectFit: "contain" }}
                />
              </Loop>
            ) : imageAsset ? (
              <Img
                src={staticFile(imageAsset)}
                style={{ width: "100%", height: "100%", objectFit: "contain" }}
              />
            ) : (
              <div
                style={{
                  fontFamily: theme.fontMono,
                  fontSize: 16,
                  color: theme.muted,
                }}
              >
                [PROTOTYPE VIEWPORT READY]
              </div>
            )}
          </div>

          {/* Top-Left Live Telemetry HUD Badge */}
          <div
            style={{
              position: "absolute",
              top: 14,
              left: 16,
              padding: "5px 12px",
              borderRadius: 6,
              background: "rgba(5, 9, 17, 0.82)",
              border: `1px solid ${theme.border}`,
              fontFamily: theme.fontMono,
              fontSize: 11,
              color: theme.accent,
              letterSpacing: "0.08em",
            }}
          >
            ● PROTOTYPE CAPTURE · {videoAsset || imageAsset || "BENCHMARK RIG"}
          </div>

          {/* Timed Engineering Callouts */}
          {animations.map((anim, idx) => (
            <Callout key={idx} animation={anim} theme={theme} index={idx} />
          ))}
        </div>

        {/* Right: Timed Operation Step Sequence */}
        {animations.length > 0 && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              background: theme.surface,
              border: `1.5px solid ${theme.border}`,
              borderRadius: theme.radius,
              padding: "20px 22px",
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: theme.fontMono,
                  fontSize: 11,
                  fontWeight: 700,
                  color: theme.muted,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  marginBottom: 14,
                }}
              >
                OPERATION SEQUENCE & ANNOTATIONS
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {animations.map((anim, idx) => {
                  const isActive =
                    currentSec >= anim.start &&
                    currentSec <= anim.start + anim.duration;
                  const isPast = currentSec > anim.start + anim.duration;
                  return (
                    <div
                      key={idx}
                      style={{
                        padding: "12px 14px",
                        borderRadius: Math.max(6, theme.radius - 4),
                        background: isActive ? theme.surfaceElevated : "transparent",
                        border: `1.5px solid ${
                          isActive
                            ? theme.accent
                            : isPast
                            ? theme.success
                            : theme.border
                        }`,
                        opacity: currentSec >= anim.start - 0.3 ? 1 : 0.45,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontFamily: theme.fontMono,
                          fontSize: 11,
                          color: isActive
                            ? theme.accent
                            : isPast
                            ? theme.success
                            : theme.muted,
                          marginBottom: 4,
                        }}
                      >
                        <span>
                          STEP 0{idx + 1} · {anim.target || anim.type.toUpperCase()}
                        </span>
                        <span>
                          {anim.start.toFixed(1)}s–{(anim.start + anim.duration).toFixed(1)}s
                        </span>
                      </div>
                      <div
                        style={{
                          fontFamily: theme.fontDisplay,
                          fontSize: 16,
                          fontWeight: 700,
                          color: theme.ink,
                        }}
                      >
                        {anim.text || anim.target}
                      </div>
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
                paddingTop: 10,
              }}
            >
              SYNCED TO STORYBOARD.JSON TIMELINE
            </div>
          </div>
        )}
      </div>
    </SceneShell>
  );
};
