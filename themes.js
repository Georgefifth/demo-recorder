"use strict";

// Visual-direction presets for card scenes & video styling. Each preset defines
// palette, typography tokens (Google Fonts + fallbacks), surface styling, mood,
// and a default conversational TTS voice persona (overridable via --voice).
// See DESIGN.md for when to pick which. Don't blend presets — commit to one.
module.exports = {
  // dark navy + neon teal — dev tools, AI, security dashboards
  "dark-premium": {
    accent: "#5eead4", bg1: "#0d1b2e", bg2: "#05080f",
    fontDisplay: "'Plus Jakarta Sans', 'Ubuntu Sans', system-ui, sans-serif",
    fontBody: "'Plus Jakarta Sans', 'Ubuntu Sans', system-ui, sans-serif",
    fontMono: "'JetBrains Mono', 'Ubuntu Mono', monospace",
    radius: "16px", badgeRadius: "999px",
    voice: "en-US-AndrewMultilingualNeural",
    type: "bold geometric sans", mood: "expensive, quiet",
  },

  // mono green on near-black — hacker/security tools, terminal aesthetic
  "terminal": {
    accent: "#3dff7a", bg1: "#09130c", bg2: "#030604",
    fontDisplay: "'JetBrains Mono', 'Ubuntu Mono', monospace",
    fontBody: "'JetBrains Mono', 'Ubuntu Mono', monospace",
    fontMono: "'JetBrains Mono', 'Ubuntu Mono', monospace",
    radius: "2px", badgeRadius: "2px",
    voice: "en-US-BrianMultilingualNeural",
    type: "monospace, uppercase labels", mood: "raw, technical",
  },

  // warm paper + signal red — research, reports, journalism, healthcare
  "editorial": {
    accent: "#c83214", bg1: "#fbf9f3", bg2: "#efeae0", theme: "light",
    fontDisplay: "'Fraunces', 'Playfair Display', 'Noto Serif Display', Georgia, serif",
    fontBody: "'Plus Jakarta Sans', 'Noto Sans', sans-serif",
    fontMono: "'JetBrains Mono', 'Ubuntu Mono', monospace",
    radius: "4px", badgeRadius: "4px",
    voice: "en-US-AvaMultilingualNeural",
    type: "serif display + sans body", mood: "measured, literary",
  },

  // white + one saturated accent, strict grid — enterprise, fintech, briefings
  "swiss": {
    accent: "#e54d2e", bg1: "#ffffff", bg2: "#f1f1ef", theme: "light",
    fontDisplay: "'Space Grotesk', 'Nimbus Sans', 'Helvetica Neue', sans-serif",
    fontBody: "'Inter', 'Noto Sans', sans-serif",
    fontMono: "'JetBrains Mono', 'Ubuntu Mono', monospace",
    radius: "0px", badgeRadius: "0px",
    voice: "en-GB-RyanNeural",
    type: "neo-grotesque sans, tight tracking", mood: "precise, calm",
  },

  // cream + warm orange/coral — education, consumer, community, health
  "playful": {
    accent: "#ea580c", bg1: "#fff8ee", bg2: "#f9ead6", theme: "light",
    fontDisplay: "'Syne', 'Plus Jakarta Sans', sans-serif",
    fontBody: "'Plus Jakarta Sans', 'Ubuntu', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    radius: "24px", badgeRadius: "999px",
    voice: "en-US-EmmaMultilingualNeural",
    type: "rounded expressive display + warm body", mood: "warm, inviting",
  },

  // light gray + hard black borders + offset shadow — startup pitch, bold tools
  "neo-brutal": {
    accent: "#ff471a", bg1: "#f4f3ee", bg2: "#e5e3dc", theme: "light",
    fontDisplay: "'Space Grotesk', 'Ubuntu Sans', sans-serif",
    fontBody: "'Space Grotesk', 'Noto Sans', sans-serif",
    fontMono: "'JetBrains Mono', 'Ubuntu Mono', monospace",
    radius: "0px", badgeRadius: "0px",
    voice: "en-US-AriaNeural",
    type: "grotesk display + hard black borders", mood: "loud, punchy",
  },

  // deep plum + champagne gold — premium, awards, creative studios
  "luxury": {
    accent: "#d4af37", bg1: "#191321", bg2: "#0b0810",
    fontDisplay: "'Cormorant Garamond', 'Noto Serif Display', Georgia, serif",
    fontBody: "'Plus Jakarta Sans', 'Noto Sans', sans-serif",
    fontMono: "'JetBrains Mono', monospace",
    radius: "2px", badgeRadius: "999px",
    voice: "en-GB-SoniaNeural",
    type: "high-contrast serif, wide tracking", mood: "rare, ceremonious",
  },
};
