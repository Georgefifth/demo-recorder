import React from "react";
import { DesignSystem } from "../styles/theme";
import { SceneConfig, ValidationMetric } from "../types/storyboard";
import { DataChart } from "../components/DataChart";
import { SceneShell } from "../components/SceneShell";

interface SceneProps {
  scene: SceneConfig;
  theme: DesignSystem;
  projectName: string;
  sceneIndex?: number;
  totalScenes?: number;
}

const DEFAULT_METRICS: ValidationMetric[] = [
  {
    id: "latency",
    label: "Closed-Loop Control Latency",
    value: 1.8,
    unit: "ms",
    baseline: 14.5,
    status: "verified",
    note: "Measured across 10,000 hardware-in-the-loop cycles",
  },
  {
    id: "repeatability",
    label: "Positional Repeatability",
    value: 99.4,
    unit: "%",
    baseline: 84.0,
    status: "verified",
    note: "Sub-micron optical encoder bench test at 25°C",
  },
];

export const ValidationScene: React.FC<SceneProps> = ({
  scene,
  theme,
  projectName,
  sceneIndex = 0,
  totalScenes = 1,
}) => {
  const metrics =
    scene.metrics && scene.metrics.length > 0 ? scene.metrics : DEFAULT_METRICS;

  return (
    <SceneShell
      theme={theme}
      kicker={scene.kicker || "TECHNICAL VALIDATION"}
      title={scene.title}
      subtitle={scene.subtitle}
      sceneIndex={sceneIndex}
      totalScenes={totalScenes}
      projectName={projectName}
      footer={scene.footer}
    >
      <DataChart
        metrics={metrics}
        limitations={scene.limitations}
        animations={scene.animations}
        theme={theme}
      />
    </SceneShell>
  );
};
