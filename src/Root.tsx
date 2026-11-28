import React from "react";
import {
  AbsoluteFill,
  Audio,
  Composition,
  Sequence,
  staticFile,
} from "remotion";
import defaultStoryboardJson from "../planning/storyboard.json";
import { CaptionsOverlay } from "./components/CaptionsOverlay";
import { ConclusionScene } from "./scenes/Conclusion";
import { ConceptScene } from "./scenes/Concept";
import { OpeningScene } from "./scenes/Opening";
import { ProblemScene } from "./scenes/Problem";
import { PrototypeScene } from "./scenes/Prototype";
import { RoadmapScene } from "./scenes/Roadmap";
import { ValidationScene } from "./scenes/Validation";
import { getDesignSystem } from "./styles/theme";
import { SceneConfig, Storyboard } from "./types/storyboard";

export interface PresentationProps {
  storyboard: Storyboard;
  targetSceneId?: string;
}

const DEFAULT_STORYBOARD = defaultStoryboardJson as unknown as Storyboard;

export const SceneDispatcher: React.FC<{
  scene: SceneConfig;
  storyboard: Storyboard;
  sceneIndex: number;
  totalScenes: number;
}> = ({ scene, storyboard, sceneIndex, totalScenes }) => {
  const theme = getDesignSystem(storyboard.preset);
  const projectName = storyboard.project_name || "TECHNICAL PRESENTATION";

  const renderVisual = () => {
    switch (scene.visual_type) {
      case "opening_title":
        return (
          <OpeningScene
            scene={scene}
            theme={theme}
            projectName={projectName}
            sceneIndex={sceneIndex}
            totalScenes={totalScenes}
          />
        );
      case "problem_flow":
        return (
          <ProblemScene
            scene={scene}
            theme={theme}
            projectName={projectName}
            sceneIndex={sceneIndex}
            totalScenes={totalScenes}
          />
        );
      case "engineering_concept":
      case "exploded_view":
      case "three_3d_stage":
        return (
          <ConceptScene
            scene={scene}
            theme={theme}
            projectName={projectName}
            sceneIndex={sceneIndex}
            totalScenes={totalScenes}
          />
        );
      case "real_footage_with_annotations":
        return (
          <PrototypeScene
            scene={scene}
            theme={theme}
            projectName={projectName}
            sceneIndex={sceneIndex}
            totalScenes={totalScenes}
          />
        );
      case "technical_validation":
        return (
          <ValidationScene
            scene={scene}
            theme={theme}
            projectName={projectName}
            sceneIndex={sceneIndex}
            totalScenes={totalScenes}
          />
        );
      case "development_roadmap":
        return (
          <RoadmapScene
            scene={scene}
            theme={theme}
            projectName={projectName}
            sceneIndex={sceneIndex}
            totalScenes={totalScenes}
          />
        );
      case "closing_summary":
      default:
        return (
          <ConclusionScene
            scene={scene}
            theme={theme}
            projectName={projectName}
            sceneIndex={sceneIndex}
            totalScenes={totalScenes}
          />
        );
    }
  };

  return (
    <AbsoluteFill>
      {renderVisual()}
      {scene.audio_file && <Audio src={staticFile(scene.audio_file)} />}
      <CaptionsOverlay
        narration={scene.narration}
        captions={scene.captions}
        theme={theme}
      />
    </AbsoluteFill>
  );
};

export const TechnicalPresentation: React.FC<PresentationProps> = ({
  storyboard,
  targetSceneId,
}) => {
  const sb = storyboard || DEFAULT_STORYBOARD;
  const fps = sb.fps || 30;
  const scenes = targetSceneId
    ? sb.scenes.filter((s) => s.scene_id === targetSceneId)
    : sb.scenes;

  let currentFrame = 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#050911" }}>
      {scenes.map((scene, idx) => {
        const durationInFrames = Math.max(15, Math.round((scene.duration || 4) * fps));
        const fromFrame = currentFrame;
        currentFrame += durationInFrames;

        return (
          <Sequence
            key={scene.scene_id || idx}
            from={fromFrame}
            durationInFrames={durationInFrames}
            name={`${scene.scene_id} (${scene.visual_type})`}
          >
            <SceneDispatcher
              scene={scene}
              storyboard={sb}
              sceneIndex={idx}
              totalScenes={scenes.length}
            />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="TechnicalPresentation"
        component={TechnicalPresentation as unknown as React.FC<Record<string, unknown>>}
        defaultProps={{
          storyboard: DEFAULT_STORYBOARD,
        }}
        fps={DEFAULT_STORYBOARD.fps || 30}
        width={DEFAULT_STORYBOARD.width || 1920}
        height={DEFAULT_STORYBOARD.height || 1080}
        durationInFrames={Math.max(
          30,
          Math.round(
            DEFAULT_STORYBOARD.scenes.reduce((acc, s) => acc + (s.duration || 4), 0) *
              (DEFAULT_STORYBOARD.fps || 30)
          )
        )}
        calculateMetadata={({ props }) => {
          const sb = (props?.storyboard as Storyboard) || DEFAULT_STORYBOARD;
          const targetId = props?.targetSceneId as string | undefined;
          const fps = sb.fps || 30;
          const activeScenes = targetId
            ? sb.scenes.filter((s) => s.scene_id === targetId)
            : sb.scenes;
          const totalSec = activeScenes.reduce((acc, s) => acc + (s.duration || 4), 0);
          return {
            fps,
            width: sb.width || 1920,
            height: sb.height || 1080,
            durationInFrames: Math.max(15, Math.round(totalSec * fps)),
          };
        }}
      />

      {/* Individual Scene Preview Compositions */}
      {DEFAULT_STORYBOARD.scenes.map((scene) => {
        const fps = DEFAULT_STORYBOARD.fps || 30;
        const safeId = `Scene-${scene.scene_id.replace(/[^a-zA-Z0-9-]/g, "-")}`;
        return (
          <Composition
            key={safeId}
            id={safeId}
            component={TechnicalPresentation as unknown as React.FC<Record<string, unknown>>}
            defaultProps={{
              storyboard: DEFAULT_STORYBOARD,
              targetSceneId: scene.scene_id,
            }}
            fps={fps}
            width={DEFAULT_STORYBOARD.width || 1920}
            height={DEFAULT_STORYBOARD.height || 1080}
            durationInFrames={Math.max(15, Math.round((scene.duration || 4) * fps))}
          />
        );
      })}
    </>
  );
};
