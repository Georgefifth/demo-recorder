import React from "react";
import { DesignSystem } from "../styles/theme";
import { DiagramEdge, DiagramNode, SceneConfig } from "../types/storyboard";
import { SceneShell } from "../components/SceneShell";
import { TechnicalDiagram } from "../components/TechnicalDiagram";

interface SceneProps {
  scene: SceneConfig;
  theme: DesignSystem;
  projectName: string;
  sceneIndex?: number;
  totalScenes?: number;
}

const DEFAULT_PROBLEM_NODES: DiagramNode[] = [
  {
    id: "step_input",
    label: "Raw Sensor / Input",
    sublabel: "Unfiltered field telemetry",
    category: "input",
    metric: "1.2 kHz",
  },
  {
    id: "step_manual",
    label: "Manual Calibration",
    sublabel: "Operator alignment bottleneck",
    category: "bottleneck",
    metric: "+42s drift",
  },
  {
    id: "step_cloud",
    label: "Round-Trip Inference",
    sublabel: "Network jitter & packet drop",
    category: "bottleneck",
    metric: "480ms p99",
  },
  {
    id: "step_actuation",
    label: "Delayed Actuation",
    sublabel: "Missed real-time control window",
    category: "output",
    metric: "18% fail",
  },
];

const DEFAULT_PROBLEM_EDGES: DiagramEdge[] = [
  { from: "step_input", to: "step_manual", label: "RAW STREAM", status: "normal" },
  { from: "step_manual", to: "step_cloud", label: "BOTTLENECK #1", status: "bottleneck" },
  { from: "step_cloud", to: "step_actuation", label: "LATENCY SPIKE", status: "bottleneck" },
];

export const ProblemScene: React.FC<SceneProps> = ({
  scene,
  theme,
  projectName,
  sceneIndex = 0,
  totalScenes = 1,
}) => {
  const nodes = scene.diagram?.nodes?.length ? scene.diagram.nodes : DEFAULT_PROBLEM_NODES;
  const edges = scene.diagram?.edges?.length ? scene.diagram.edges : DEFAULT_PROBLEM_EDGES;

  return (
    <SceneShell
      theme={theme}
      kicker={scene.kicker || "PROBLEM ANALYSIS"}
      title={scene.title}
      subtitle={scene.subtitle}
      sceneIndex={sceneIndex}
      totalScenes={totalScenes}
      projectName={projectName}
      footer={scene.footer}
    >
      <TechnicalDiagram
        nodes={nodes}
        edges={edges}
        animations={scene.animations}
        theme={theme}
      />
    </SceneShell>
  );
};
