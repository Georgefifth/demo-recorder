export type PresetName =
  | "dark-premium"
  | "terminal"
  | "editorial"
  | "swiss"
  | "playful"
  | "neo-brutal"
  | "luxury";

export type VisualType =
  | "opening_title"
  | "problem_flow"
  | "engineering_concept"
  | "exploded_view"
  | "three_3d_stage"
  | "real_footage_with_annotations"
  | "technical_validation"
  | "development_roadmap"
  | "closing_summary";

export type AnimationType =
  | "highlight"
  | "label"
  | "explode"
  | "zoom"
  | "arrow"
  | "pulse"
  | "step";

export interface TimedAnimation {
  type: AnimationType;
  target?: string;
  text?: string;
  subtext?: string;
  /** Start time in seconds relative to scene start */
  start: number;
  /** Duration in seconds */
  duration: number;
  /** Optional normalized coordinates (0-100) for overlay callouts on footage/images */
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  color?: string;
}

export interface DiagramNode {
  id: string;
  label: string;
  sublabel?: string;
  category?: "input" | "core" | "actuator" | "sensor" | "output" | "bottleneck";
  metric?: string;
  x?: number;
  y?: number;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
  status?: "normal" | "bottleneck" | "optimized";
}

export interface ExplodedPart {
  id: string;
  name: string;
  spec: string;
  role: string;
  /** Layer index from top (-2, -1, 0, +1, +2) or explicit offset */
  layer: number;
  offsetX?: number;
  offsetY?: number;
  color?: string;
  image?: string;
}

export interface ValidationMetric {
  id?: string;
  label: string;
  value: number;
  unit: string;
  baseline?: number;
  target?: number;
  status: "verified" | "in_progress" | "limitation";
  note?: string;
}

export interface RoadmapMilestone {
  phase: string;
  title: string;
  date: string;
  status: "completed" | "current" | "planned";
  deliverables: string[];
}

export interface CaptionCue {
  start: number;
  end: number;
  text: string;
}

export interface LiveCaptureAction {
  type:
    | "goto"
    | "fill"
    | "type"
    | "click"
    | "hover"
    | "spotlight"
    | "wait"
    | "waitFor"
    | "scrollIntoView"
    | "exec"
    | "screenshot";
  sel?: string;
  text?: string;
  url?: string;
  ms?: number;
  timeout?: number;
  delay?: number;
  typewrite?: boolean;
  label?: string;
  js?: string;
  path?: string;
}

export interface SceneConfig {
  scene_id: string;
  title: string;
  subtitle?: string;
  kicker?: string;
  /** Duration in seconds */
  duration: number;
  narration?: string;
  visual_type: VisualType;
  /** Fact IDs from project/facts.json backing this scene's technical claims */
  fact_ids?: string[];
  /** Relative paths under public/ (e.g. "images/prototype_front.svg", "footage/prototype_demo.mp4") */
  assets?: string[];
  /** Optional audio file path under public/ (e.g. "audio/scene-01.wav") */
  audio_file?: string;
  /** Optional frame-accurate caption cues for this scene (relative to scene start in seconds) */
  captions?: CaptionCue[];
  /** Choreographed animations triggered at specific seconds within the scene */
  animations?: TimedAnimation[];
  /** Optional structured data for specific visual types */
  diagram?: {
    nodes: DiagramNode[];
    edges: DiagramEdge[];
  };
  exploded_parts?: ExplodedPart[];
  metrics?: ValidationMetric[];
  limitations?: string[];
  milestones?: RoadmapMilestone[];
  badges?: string[];
  footer?: string;
  /** Hybrid mode: live web URL capture via Playwright that feeds directly into PrototypeScene */
  live_capture?: {
    url?: string;
    session?: string;
    actions?: LiveCaptureAction[];
  };
}

export interface Storyboard {
  project_name: string;
  tagline?: string;
  preset?: PresetName;
  fps?: number;
  width?: number;
  height?: number;
  bgm?: string | boolean;
  voice?: string;
  scenes: SceneConfig[];
}

export interface FactClaim {
  fact_id?: string;
  claim: string;
  status: "verified" | "in_progress" | "unverified";
  evidence: string[];
  allowed_in_video: boolean;
  forbidden_phrases?: string[];
}

export interface ProjectFactsFile {
  project_name: string;
  last_updated?: string;
  facts: FactClaim[];
}

export interface ProjectConstraints {
  max_words_per_title: number;
  max_words_per_callout: number;
  max_bullets_per_scene: number;
  max_narration_words_per_sec: number;
  forbid_unverified_claims: boolean;
  forbid_ai_generated_prototype_evidence: boolean;
  resolution: { width: number; height: number; fps: number };
}
