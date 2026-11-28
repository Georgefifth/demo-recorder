import React, { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import gsap from "gsap";
import { DesignSystem } from "../styles/theme";
import { ExplodedPart, TimedAnimation } from "../types/storyboard";

interface ThreeAnatomyStageProps {
  parts: ExplodedPart[];
  animations?: TimedAnimation[];
  theme: DesignSystem;
}

export const ThreeAnatomyStage: React.FC<ThreeAnatomyStageProps> = ({
  parts,
  animations = [],
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const currentSec = frame / fps;
  const totalSec = durationInFrames / fps;

  // Deterministic GSAP timeline driven by Remotion frame clock
  const animState = useMemo(() => {
    const state = {
      explode: 0,
      camAngle: -0.45,
      camElevation: 1.6,
      pulse: 0,
    };
    const tl = gsap.timeline({ paused: true });
    tl.to(state, {
      explode: 1,
      camAngle: 0.55,
      camElevation: 2.15,
      duration: Math.max(1.5, totalSec * 0.45),
      ease: "power3.out",
    })
      .to(state, {
        camAngle: 1.25,
        pulse: 1,
        duration: Math.max(1.0, totalSec * 0.35),
        ease: "sine.inOut",
      })
      .to(state, {
        explode: 0.2,
        camAngle: 1.65,
        camElevation: 1.4,
        duration: Math.max(0.8, totalSec * 0.2),
        ease: "power2.inOut",
      });

    tl.seek(currentSec);
    return state;
  }, [currentSec, totalSec]);

  // Deterministic particle coordinates (Three.js / three.quarks style telemetry cloud)
  const particlePositions = useMemo(() => {
    const count = 90;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996;
      const r = 1.8 + (i % 7) * 0.32;
      arr[i * 3] = Math.cos(a + currentSec * 0.35) * r;
      arr[i * 3 + 1] = ((i / count) - 0.5) * 3.6;
      arr[i * 3 + 2] = Math.sin(a + currentSec * 0.35) * r;
    }
    return arr;
  }, [currentSec]);

  const camRadius = 5.2;
  const camX = Math.sin(animState.camAngle) * camRadius;
  const camZ = Math.cos(animState.camAngle) * camRadius;
  const camY = animState.camElevation;

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        display: "grid",
        gridTemplateColumns: "1.35fr 1fr",
        gap: 24,
        alignItems: "center",
      }}
    >
      {/* Left: Real Three.js 3D Stage */}
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          minHeight: 380,
          background: "rgba(4, 8, 16, 0.72)",
          border: `1.5px solid ${theme.border}`,
          borderRadius: theme.radius,
          overflow: "hidden",
        }}
      >
        <ThreeCanvas
          width={Math.round(width * 0.52)}
          height={Math.round(height * 0.62)}
          camera={{ position: [camX, camY, camZ], fov: 38 }}
        >
          <ambientLight intensity={0.75} />
          <directionalLight position={[5, 8, 5]} intensity={1.8} color="#ffffff" />
          <pointLight position={[-4, -2, 4]} intensity={1.1} color={theme.accent} />

          <group rotation={[0, animState.camAngle * 0.5, 0]}>
            {parts.map((part, idx) => {
              const activeAnim = animations.find(
                (a) =>
                  (a.target === part.id || a.target === part.name) &&
                  currentSec >= a.start &&
                  currentSec <= a.start + a.duration
              );
              const isHighlighted = Boolean(activeAnim);
              const layerIndex = part.layer ?? idx - (parts.length - 1) / 2;
              const yPos = -layerIndex * (0.42 + animState.explode * 0.68);
              const colorHex = isHighlighted
                ? theme.accent
                : idx % 2 === 0
                ? "#38bdf8"
                : "#64748b";

              return (
                <group key={part.id} position={[0, yPos, 0]}>
                  <mesh scale={isHighlighted ? [1.08, 1.08, 1.08] : [1, 1, 1]}>
                    {idx === 0 || idx === parts.length - 1 ? (
                      <cylinderGeometry args={[1.45, 1.45, 0.24, 32]} />
                    ) : (
                      <boxGeometry args={[2.3, 0.26, 2.3]} />
                    )}
                    <meshStandardMaterial
                      color={colorHex}
                      metalness={0.55}
                      roughness={0.28}
                      emissive={isHighlighted ? new THREE.Color(theme.accent) : new THREE.Color("#000000")}
                      emissiveIntensity={isHighlighted ? 0.42 : 0.05}
                    />
                  </mesh>
                </group>
              );
            })}

            {/* Particle Telemetry Cloud */}
            <points>
              <bufferGeometry>
                <bufferAttribute
                  attach="attributes-position"
                  args={[particlePositions, 3]}
                />
              </bufferGeometry>
              <pointsMaterial color={theme.accent} size={0.055} transparent opacity={0.75} />
            </points>
          </group>
        </ThreeCanvas>

        <div
          style={{
            position: "absolute",
            top: 12,
            left: 14,
            padding: "4px 10px",
            borderRadius: 6,
            background: "rgba(5, 9, 17, 0.85)",
            border: `1px solid ${theme.border}`,
            fontFamily: theme.fontMono,
            fontSize: 11,
            color: theme.accent,
          }}
        >
          ● THREE.JS + GSAP 3D RIG · EXPLODE={(animState.explode * 100).toFixed(0)}%
        </div>
      </div>

      {/* Right: Component Spec Readout */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {parts.map((part, idx) => {
          const activeAnim = animations.find(
            (a) =>
              (a.target === part.id || a.target === part.name) &&
              currentSec >= a.start &&
              currentSec <= a.start + a.duration
          );
          const isHighlighted = Boolean(activeAnim);
          return (
            <div
              key={part.id}
              style={{
                padding: "14px 18px",
                borderRadius: theme.radius,
                background: isHighlighted ? theme.surfaceElevated : theme.surface,
                border: `${isHighlighted ? 2.5 : 1.5}px solid ${
                  isHighlighted ? theme.accent : theme.border
                }`,
              }}
            >
              <div
                style={{
                  fontFamily: theme.fontMono,
                  fontSize: 11,
                  fontWeight: 700,
                  color: isHighlighted ? theme.accent : theme.muted,
                  marginBottom: 4,
                }}
              >
                3D MODULE 0{idx + 1} · {part.spec}
              </div>
              <div
                style={{
                  fontFamily: theme.fontDisplay,
                  fontSize: 18,
                  fontWeight: 700,
                  color: theme.ink,
                }}
              >
                {part.name}
              </div>
              <div
                style={{
                  fontFamily: theme.fontBody,
                  fontSize: 13,
                  color: theme.muted,
                  marginTop: 3,
                }}
              >
                {activeAnim?.text || part.role}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
