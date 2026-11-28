import React from "react";
import { DesignSystem } from "../styles/theme";
import { ExplodedPart, SceneConfig } from "../types/storyboard";
import { ExplodedView } from "../components/ExplodedView";
import { SceneShell } from "../components/SceneShell";
import { TechnicalDiagram } from "../components/TechnicalDiagram";
import { ThreeAnatomyStage } from "../components/ThreeAnatomyStage";

interface SceneProps {
  scene: SceneConfig;
  theme: DesignSystem;
  projectName: string;
  sceneIndex?: number;
  totalScenes?: number;
}

const DEFAULT_EXPLODED_PARTS: ExplodedPart[] = [
  {
    id: "optical_shroud",
    name: "Optical Sensor Shroud",
    spec: "CNC 6061-T6 · IP65 SEAL",
    role: "Isolates coaxial optics from ambient thermal drift",
    layer: -1.6,
  },
  {
    id: "main_component",
    name: "Deterministic Compute Core",
    spec: "ARM CORTEX-M7 + FPGA DSP",
    role: "Executes closed-loop sensor fusion in 1.8ms",
    layer: -0.5,
  },
  {
    id: "actuator_stage",
    name: "Piezo Flexure Stage",
    spec: "SUB-MICRON STROKE · 420 HZ",
    role: "Zero-backlash mechanical actuation assembly",
    layer: 0.6,
  },
  {
    id: "base_manifold",
    name: "Thermal Isolation Base",
    spec: "PASSIVE HEAT DISSIPATION",
    role: "Rigid kinematic mount with Quick-Lock interface",
    layer: 1.7,
  },
];

export const ConceptScene: React.FC<SceneProps> = ({
  scene,
  theme,
  projectName,
  sceneIndex = 0,
  totalScenes = 1,
}) => {
  const isThree3D = scene.visual_type === "three_3d_stage";
  const isExploded =
    isThree3D ||
    scene.visual_type === "exploded_view" ||
    (scene.exploded_parts && scene.exploded_parts.length > 0) ||
    !scene.diagram;

  const parts =
    scene.exploded_parts && scene.exploded_parts.length > 0
      ? scene.exploded_parts
      : DEFAULT_EXPLODED_PARTS;

  return (
    <SceneShell
      theme={theme}
      kicker={
        scene.kicker ||
        (isThree3D
          ? "3D ANATOMY & GSAP RIG"
          : isExploded
          ? "EXPLODED ARCHITECTURE"
          : "ENGINEERING CONCEPT")
      }
      title={scene.title}
      subtitle={scene.subtitle}
      sceneIndex={sceneIndex}
      totalScenes={totalScenes}
      projectName={projectName}
      footer={scene.footer}
    >
      {isThree3D ? (
        <ThreeAnatomyStage parts={parts} animations={scene.animations} theme={theme} />
      ) : isExploded ? (
        <ExplodedView parts={parts} animations={scene.animations} theme={theme} />
      ) : (
        <TechnicalDiagram
          nodes={scene.diagram!.nodes}
          edges={scene.diagram!.edges}
          animations={scene.animations}
          theme={theme}
        />
      )}
    </SceneShell>
  );
};
