"use strict";

// Visual-direction presets for card scenes. Each preset = card params
// (accent/bg1/bg2/theme) + authoring hints for slide/figma work.
// See DESIGN.md for when to pick which. Don't blend presets — commit to one.
module.exports = {
  // dark navy + neon teal — dev tools, AI, security dashboards
  "dark-premium": { accent: "#5eead4", bg1: "#0d1b2e", bg2: "#05080f",
    radius: "pill/soft", type: "bold geometric sans", mood: "expensive, quiet" },

  // mono green on near-black — hacker/security tools, terminal aesthetic
  "terminal": { accent: "#3dff7a", bg1: "#0a120c", bg2: "#040704",
    radius: "0px", type: "monospace, uppercase labels", mood: "raw, technical" },

  // warm paper + signal red — research, reports, journalism
  "editorial": { accent: "#d13415", bg1: "#faf9f4", bg2: "#f1eee4", theme: "light",
    radius: "2px", type: "serif display + sans body", mood: "measured, literary" },

  // white + one saturated accent, strict grid — enterprise, fintech, briefings
  "swiss": { accent: "#e54d2e", bg1: "#ffffff", bg2: "#f2f2f0", theme: "light",
    radius: "0-4px", type: "one sans, tight tracking", mood: "precise, calm" },

  // cream + saturated primaries — education, kids, campaigns
  "playful": { accent: "#e85d04", bg1: "#fdf6ec", bg2: "#f7ead9", theme: "light",
    radius: "24px", type: "rounded sans, big friendly numerals", mood: "warm, inviting" },

  // light gray + hard black borders — startup pitch, opinionated products
  "neo-brutal": { accent: "#e54d2e", bg1: "#f0f0f0", bg2: "#dcdcdc", theme: "light",
    radius: "0px", type: "grotesk display + mono labels", mood: "loud, punchy" },

  // deep plum + gold — premium, awards, luxury-adjacent
  "luxury": { accent: "#c9a959", bg1: "#1a1420", bg2: "#0d0a11",
    radius: "2px", type: "serif display, wide tracking", mood: "rare, ceremonious" },
};
