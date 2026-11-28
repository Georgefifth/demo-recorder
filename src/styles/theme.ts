import { PresetName } from "../types/storyboard";

export interface DesignSystem {
  name: PresetName;
  accent: string;
  accentSoft: string;
  secondary: string;
  warning: string;
  danger: string;
  success: string;
  bg1: string;
  bg2: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  ink: string;
  muted: string;
  isLight: boolean;
  fontDisplay: string;
  fontBody: string;
  fontMono: string;
  radius: number;
  badgeRadius: number;
  gridColor: string;
}

export const DESIGN_PRESETS: Record<PresetName, DesignSystem> = {
  "dark-premium": {
    name: "dark-premium",
    accent: "#38BDF8",
    accentSoft: "rgba(56, 189, 248, 0.16)",
    secondary: "#5EEAD4",
    warning: "#F59E0B",
    danger: "#FB7185",
    success: "#34D399",
    bg1: "#0B1626",
    bg2: "#050911",
    surface: "rgba(15, 25, 42, 0.82)",
    surfaceElevated: "rgba(22, 37, 62, 0.94)",
    border: "rgba(148, 163, 184, 0.20)",
    ink: "#F8FAFC",
    muted: "#94A3B8",
    isLight: false,
    fontDisplay: "'Plus Jakarta Sans', 'Ubuntu Sans', system-ui, sans-serif",
    fontBody: "'Inter', 'Plus Jakarta Sans', 'Ubuntu Sans', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', 'Ubuntu Mono', monospace",
    radius: 14,
    badgeRadius: 999,
    gridColor: "rgba(148, 163, 184, 0.055)",
  },
  terminal: {
    name: "terminal",
    accent: "#3DFF7A",
    accentSoft: "rgba(61, 255, 122, 0.14)",
    secondary: "#22D3EE",
    warning: "#FACC15",
    danger: "#F87171",
    success: "#3DFF7A",
    bg1: "#09130C",
    bg2: "#030604",
    surface: "rgba(10, 24, 15, 0.88)",
    surfaceElevated: "rgba(14, 34, 21, 0.95)",
    border: "rgba(61, 255, 122, 0.26)",
    ink: "#ECFDF5",
    muted: "#6EE7B7",
    isLight: false,
    fontDisplay: "'JetBrains Mono', 'Ubuntu Mono', monospace",
    fontBody: "'JetBrains Mono', 'Ubuntu Mono', monospace",
    fontMono: "'JetBrains Mono', 'Ubuntu Mono', monospace",
    radius: 4,
    badgeRadius: 4,
    gridColor: "rgba(61, 255, 122, 0.06)",
  },
  editorial: {
    name: "editorial",
    accent: "#C83214",
    accentSoft: "rgba(200, 50, 20, 0.12)",
    secondary: "#1D4ED8",
    warning: "#D97706",
    danger: "#DC2626",
    success: "#15803D",
    bg1: "#FBF9F3",
    bg2: "#EFEAE0",
    surface: "rgba(255, 255, 255, 0.88)",
    surfaceElevated: "#FFFFFF",
    border: "rgba(20, 27, 38, 0.14)",
    ink: "#141B26",
    muted: "#526277",
    isLight: true,
    fontDisplay: "'Fraunces', 'Noto Serif Display', Georgia, serif",
    fontBody: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', 'Ubuntu Mono', monospace",
    radius: 6,
    badgeRadius: 4,
    gridColor: "rgba(20, 27, 38, 0.045)",
  },
  swiss: {
    name: "swiss",
    accent: "#E54D2E",
    accentSoft: "rgba(229, 77, 46, 0.12)",
    secondary: "#0F172A",
    warning: "#D97706",
    danger: "#DC2626",
    success: "#059669",
    bg1: "#FFFFFF",
    bg2: "#F1F1EF",
    surface: "#FFFFFF",
    surfaceElevated: "#F8FAFC",
    border: "rgba(15, 23, 42, 0.16)",
    ink: "#0F172A",
    muted: "#475569",
    isLight: true,
    fontDisplay: "'Space Grotesk', 'Helvetica Neue', sans-serif",
    fontBody: "'Inter', 'Noto Sans', sans-serif",
    fontMono: "'JetBrains Mono', 'Ubuntu Mono', monospace",
    radius: 0,
    badgeRadius: 0,
    gridColor: "rgba(15, 23, 42, 0.06)",
  },
  playful: {
    name: "playful",
    accent: "#EA580C",
    accentSoft: "rgba(234, 88, 12, 0.14)",
    secondary: "#7C3AED",
    warning: "#D97706",
    danger: "#E11D48",
    success: "#0D9488",
    bg1: "#FFF8EE",
    bg2: "#F9EAD6",
    surface: "rgba(255, 255, 255, 0.90)",
    surfaceElevated: "#FFFFFF",
    border: "rgba(234, 88, 12, 0.22)",
    ink: "#1E1B18",
    muted: "#6B5E53",
    isLight: true,
    fontDisplay: "'Syne', 'Plus Jakarta Sans', sans-serif",
    fontBody: "'Plus Jakarta Sans', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    radius: 20,
    badgeRadius: 999,
    gridColor: "rgba(234, 88, 12, 0.05)",
  },
  "neo-brutal": {
    name: "neo-brutal",
    accent: "#FF471A",
    accentSoft: "rgba(255, 71, 26, 0.16)",
    secondary: "#2563EB",
    warning: "#EAB308",
    danger: "#DC2626",
    success: "#16A34A",
    bg1: "#F4F3EE",
    bg2: "#E5E3DC",
    surface: "#FFFFFF",
    surfaceElevated: "#FEF08A",
    border: "#111111",
    ink: "#111111",
    muted: "#3F3F46",
    isLight: true,
    fontDisplay: "'Space Grotesk', 'Ubuntu Sans', sans-serif",
    fontBody: "'Space Grotesk', 'Inter', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    radius: 0,
    badgeRadius: 0,
    gridColor: "rgba(17, 17, 17, 0.08)",
  },
  luxury: {
    name: "luxury",
    accent: "#D4AF37",
    accentSoft: "rgba(212, 175, 55, 0.15)",
    secondary: "#C084FC",
    warning: "#F59E0B",
    danger: "#F43F5E",
    success: "#10B981",
    bg1: "#191321",
    bg2: "#0B0810",
    surface: "rgba(32, 24, 44, 0.85)",
    surfaceElevated: "rgba(45, 34, 62, 0.94)",
    border: "rgba(212, 175, 55, 0.25)",
    ink: "#FAF5FF",
    muted: "#A8A29E",
    isLight: false,
    fontDisplay: "'Cormorant Garamond', Georgia, serif",
    fontBody: "'Plus Jakarta Sans', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    radius: 4,
    badgeRadius: 999,
    gridColor: "rgba(212, 175, 55, 0.05)",
  },
};

export function getDesignSystem(preset?: PresetName): DesignSystem {
  return DESIGN_PRESETS[preset || "dark-premium"] || DESIGN_PRESETS["dark-premium"];
}
