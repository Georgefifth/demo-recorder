import React from "react";
import { DesignSystem } from "../styles/theme";
import { RoadmapMilestone, SceneConfig } from "../types/storyboard";
import { SceneShell } from "../components/SceneShell";
import { Timeline } from "../components/Timeline";

interface SceneProps {
  scene: SceneConfig;
  theme: DesignSystem;
  projectName: string;
  sceneIndex?: number;
  totalScenes?: number;
}

const DEFAULT_MILESTONES: RoadmapMilestone[] = [
  {
    phase: "M1 · COMPLETED",
    title: "Core Architecture & Bench Rig",
    date: "Q1",
    status: "completed",
    deliverables: ["Sub-assembly CAD freeze", "Deterministic DSP loop verified"],
  },
  {
    phase: "M2 · CURRENT",
    title: "Integrated Prototype Validation",
    date: "Q2",
    status: "current",
    deliverables: ["1,000-cycle endurance telemetry", "Thermal drift compensation"],
  },
  {
    phase: "M3 · NEXT",
    title: "Field Pilot & DFM Revision",
    date: "Q3",
    status: "planned",
    deliverables: ["Injection-molded enclosure", "Multi-unit field trial"],
  },
];

export const RoadmapScene: React.FC<SceneProps> = ({
  scene,
  theme,
  projectName,
  sceneIndex = 0,
  totalScenes = 1,
}) => {
  const milestones =
    scene.milestones && scene.milestones.length > 0
      ? scene.milestones
      : DEFAULT_MILESTONES;

  return (
    <SceneShell
      theme={theme}
      kicker={scene.kicker || "DEVELOPMENT ROADMAP"}
      title={scene.title}
      subtitle={scene.subtitle}
      sceneIndex={sceneIndex}
      totalScenes={totalScenes}
      projectName={projectName}
      footer={scene.footer}
    >
      <Timeline milestones={milestones} theme={theme} />
    </SceneShell>
  );
};
