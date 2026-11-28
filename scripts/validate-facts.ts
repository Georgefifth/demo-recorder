#!/usr/bin/env npx tsx
import fs from "fs";
import path from "path";
import {
  ProjectConstraints,
  ProjectFactsFile,
  Storyboard,
  VisualType,
} from "../src/types/storyboard";

const VALID_VISUAL_TYPES = new Set<VisualType>([
  "opening_title",
  "problem_flow",
  "engineering_concept",
  "exploded_view",
  "three_3d_stage",
  "real_footage_with_annotations",
  "technical_validation",
  "development_roadmap",
  "closing_summary",
]);

export interface ValidationResult {
  errors: string[];
  warnings: string[];
  totalDuration: number;
  sceneCount: number;
  verifiedFactCount: number;
  blockedFactCount: number;
}

export function validateProject({
  rootDir = path.resolve(__dirname, ".."),
  storyboardPath,
  factsPath,
  constraintsPath,
  scriptPath,
}: {
  rootDir?: string;
  storyboardPath?: string;
  factsPath?: string;
  constraintsPath?: string;
  scriptPath?: string;
} = {}): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const sbFile = storyboardPath
    ? path.resolve(storyboardPath)
    : path.join(rootDir, "planning", "storyboard.json");
  const sbStem = path.basename(sbFile, path.extname(sbFile)).replace(/-storyboard$/, "");
  const stemFactsFile = path.join(rootDir, "project", `${sbStem}-facts.json`);
  const fcFile = factsPath
    ? path.resolve(factsPath)
    : process.env.FACTS_PATH
    ? path.resolve(process.env.FACTS_PATH)
    : sbStem !== "storyboard" && fs.existsSync(stemFactsFile)
    ? stemFactsFile
    : path.join(rootDir, "project", "facts.json");
  const cnFile = constraintsPath
    ? path.resolve(constraintsPath)
    : path.join(rootDir, "project", "constraints.json");
  const scFile = scriptPath
    ? path.resolve(scriptPath)
    : path.join(rootDir, "planning", "script.md");

  if (!fs.existsSync(sbFile)) {
    return {
      errors: [`Missing storyboard file: ${sbFile}`],
      warnings,
      totalDuration: 0,
      sceneCount: 0,
      verifiedFactCount: 0,
      blockedFactCount: 0,
    };
  }

  const storyboard = JSON.parse(fs.readFileSync(sbFile, "utf8")) as Storyboard;
  const factsData: ProjectFactsFile = fs.existsSync(fcFile)
    ? JSON.parse(fs.readFileSync(fcFile, "utf8"))
    : { project_name: storyboard.project_name || "Project", facts: [] };
  const constraints: ProjectConstraints = fs.existsSync(cnFile)
    ? JSON.parse(fs.readFileSync(cnFile, "utf8"))
    : {
        max_words_per_title: 10,
        max_words_per_callout: 12,
        max_bullets_per_scene: 4,
        max_narration_words_per_sec: 3.4,
        forbid_unverified_claims: true,
        forbid_ai_generated_prototype_evidence: true,
        resolution: { width: 1920, height: 1080, fps: 30 },
      };

  const scriptText = fs.existsSync(scFile) ? fs.readFileSync(scFile, "utf8") : "";

  // Index facts
  const factMap = new Map(
    (factsData.facts || []).map((f, idx) => [f.fact_id || `fact_${idx}`, f])
  );
  const blockedFacts = (factsData.facts || []).filter(
    (f) => !f.allowed_in_video || f.status === "unverified"
  );
  const verifiedFacts = (factsData.facts || []).filter(
    (f) => f.allowed_in_video && f.status === "verified"
  );
  const factsProjectRoot = path.dirname(path.dirname(fcFile));
  const sbProjectRoot = path.dirname(path.dirname(sbFile));

  // Verify evidence paths on verified facts (check relative to factsProjectRoot, sbProjectRoot, or rootDir)
  for (const f of verifiedFacts) {
    if (!f.evidence || f.evidence.length === 0) {
      errors.push(
        `Fact '${f.fact_id || f.claim}' is marked verified/allowed_in_video but has 0 evidence entries.`
      );
    } else {
      for (const ev of f.evidence) {
        const cleanEvPath = ev.split("#")[0];
        if (!cleanEvPath) continue;
        const foundEv = [factsProjectRoot, sbProjectRoot, rootDir, process.cwd()].some((base) =>
          fs.existsSync(path.resolve(base, cleanEvPath))
        );
        if (!foundEv) {
          errors.push(
            `Fact '${f.fact_id || f.claim}' references missing evidence file: ${cleanEvPath}`
          );
        }
      }
    }
  }

  if (!Array.isArray(storyboard.scenes) || storyboard.scenes.length === 0) {
    errors.push("Storyboard must contain a non-empty 'scenes' array.");
  }

  let totalDuration = 0;

  for (let i = 0; i < (storyboard.scenes || []).length; i++) {
    const s = storyboard.scenes[i];
    const tag = `scene[${i}] (${s.scene_id || "unnamed"})`;

    if (!s.scene_id) errors.push(`${tag}: missing 'scene_id'`);
    if (!s.title) errors.push(`${tag}: missing 'title'`);
    if (typeof s.duration !== "number" || s.duration <= 0) {
      errors.push(`${tag}: invalid duration '${s.duration}' (must be > 0 seconds)`);
    } else {
      totalDuration += s.duration;
    }

    if (!VALID_VISUAL_TYPES.has(s.visual_type)) {
      errors.push(
        `${tag}: unknown visual_type '${s.visual_type}' (allowed: ${[
          ...VALID_VISUAL_TYPES,
        ].join(", ")})`
      );
    }

    // 1. Check referenced assets exist in public/ (or external project's directory)
    for (const asset of s.assets || []) {
      const candidates = [
        path.join(rootDir, "public", asset),
        path.join(rootDir, asset),
        path.join(sbProjectRoot, "public", asset),
        path.join(sbProjectRoot, asset),
        path.join(factsProjectRoot, "public", asset),
        path.join(factsProjectRoot, asset),
      ];
      if (!candidates.some((c) => fs.existsSync(c))) {
        errors.push(`${tag}: missing asset '${asset}' (expected at public/${asset})`);
      }
    }

    if (s.audio_file) {
      const pubAudio = path.join(rootDir, "public", s.audio_file);
      if (!fs.existsSync(pubAudio)) {
        errors.push(
          `${tag}: missing audio_file '${s.audio_file}' (expected at public/${s.audio_file})`
        );
      } else {
        try {
          const { execFileSync } = require("child_process");
          const audioDur = parseFloat(
            execFileSync("ffprobe", [
              "-v",
              "quiet",
              "-show_entries",
              "format=duration",
              "-of",
              "csv=p=0",
              pubAudio,
            ]).toString()
          );
          if (audioDur > s.duration + 0.15) {
            warnings.push(
              `${tag}: audio_file '${s.audio_file}' (${audioDur.toFixed(
                2
              )}s) exceeds scene duration (${s.duration}s) — run generate-voice.py --sync-duration or shorten narration`
            );
          }
        } catch {
          // ignore ffprobe error
        }
      }
    }

    // 2. Check timed animations fit within scene duration
    for (const [aIdx, anim] of (s.animations || []).entries()) {
      if (anim.start < 0 || anim.duration <= 0) {
        errors.push(`${tag} animation[${aIdx}]: invalid start/duration`);
      }
      if (anim.start + anim.duration > s.duration + 0.5) {
        warnings.push(
          `${tag} animation[${aIdx}] (${anim.target || anim.type}): ends at ${(
            anim.start + anim.duration
          ).toFixed(1)}s which exceeds scene duration ${s.duration}s`
        );
      }
      if (anim.text) {
        const calloutWords = anim.text.trim().split(/\s+/).length;
        if (calloutWords > constraints.max_words_per_callout) {
          warnings.push(
            `${tag} animation[${aIdx}]: callout text has ${calloutWords} words (max ${constraints.max_words_per_callout} to prevent wall-of-text)`
          );
        }
      }
    }

    // 3. Anti-"小作文" (Wall-of-Text) & Narration Pacing Checks
    if (s.title) {
      const titleWords = s.title.trim().split(/\s+/).length;
      if (titleWords > constraints.max_words_per_title) {
        warnings.push(
          `${tag}: title has ${titleWords} words (recommended <= ${constraints.max_words_per_title})`
        );
      }
    }

    if (s.narration && s.duration > 0) {
      const voWords = s.narration.trim().split(/\s+/).length;
      const wps = voWords / s.duration;
      if (wps > constraints.max_narration_words_per_sec) {
        warnings.push(
          `${tag}: narration density is ${wps.toFixed(1)} words/sec (${voWords} words in ${s.duration}s; max ${constraints.max_narration_words_per_sec} wps)`
        );
      }
    }

    // 4. Fact Validation: check explicit fact_ids + scan scene text for blocked claims
    for (const fid of s.fact_ids || []) {
      const fact = factMap.get(fid);
      if (!fact) {
        errors.push(`${tag}: references unknown fact_id '${fid}' not in project/facts.json`);
      } else if (!fact.allowed_in_video || fact.status === "unverified") {
        errors.push(
          `${tag}: references disallowed/unverified fact '${fid}' ("${fact.claim}", status=${fact.status}, allowed_in_video=${fact.allowed_in_video})`
        );
      }
    }

    const combinedSceneText = [
      s.title,
      s.subtitle,
      s.narration,
      ...(s.badges || []),
      ...(s.animations || []).map((a) => `${a.text || ""} ${a.subtext || ""}`),
    ]
      .join(" ")
      .toLowerCase();

    for (const bf of blockedFacts) {
      const phrases = [bf.claim, ...(bf.forbidden_phrases || [])]
        .map((p) => p.trim().toLowerCase())
        .filter((p) => p.length >= 6);
      for (const phrase of phrases) {
        if (combinedSceneText.includes(phrase)) {
          errors.push(
            `${tag}: contains unverified/disallowed claim phrase "${phrase}" (blocked by fact '${
              bf.fact_id || bf.claim
            }')`
          );
        }
      }
    }
  }

  // Also scan planning/script.md for blocked claims
  if (scriptText) {
    const lowerScript = scriptText.toLowerCase();
    for (const bf of blockedFacts) {
      const phrases = [bf.claim, ...(bf.forbidden_phrases || [])]
        .map((p) => p.trim().toLowerCase())
        .filter((p) => p.length >= 6);
      for (const phrase of phrases) {
        if (lowerScript.includes(phrase)) {
          errors.push(
            `planning/script.md: contains unverified/disallowed claim phrase "${phrase}"`
          );
        }
      }
    }
  }

  return {
    errors,
    warnings,
    totalDuration,
    sceneCount: (storyboard.scenes || []).length,
    verifiedFactCount: verifiedFacts.length,
    blockedFactCount: blockedFacts.length,
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  let sbArg: string | undefined;
  let factsArg: string | undefined;
  let writeReport = true;
  for (const a of args) {
    if (a.startsWith("--storyboard=")) sbArg = a.split("=")[1];
    else if (a.startsWith("--facts=")) factsArg = a.split("=")[1];
    else if (a === "--no-report") writeReport = false;
    else if (!a.startsWith("--")) sbArg = a;
  }

  const rootDir = path.resolve(__dirname, "..");
  const res = validateProject({ rootDir, storyboardPath: sbArg, factsPath: factsArg });

  console.log(
    `[validate-facts] scenes: ${res.sceneCount} · total: ${res.totalDuration.toFixed(
      1
    )}s · verified facts: ${res.verifiedFactCount} · blocked unverified claims: ${
      res.blockedFactCount
    }`
  );

  for (const w of res.warnings) {
    console.log(`  ! ${w}`);
  }
  for (const e of res.errors) {
    console.error(`  ✗ ${e}`);
  }

  if (writeReport) {
    const outDir = path.join(rootDir, "output");
    fs.mkdirSync(outDir, { recursive: true });
    const reportPath = path.join(outDir, "qa_report.md");
    const statusBadge = res.errors.length === 0 ? "PASS" : "FAIL";
    const md = `# Technical Presentation QA & Fact Validation Report

- **Status**: **${statusBadge}**
- **Scenes**: ${res.sceneCount}
- **Total Timeline Duration**: ${res.totalDuration.toFixed(1)}s (${Math.round(
      res.totalDuration * 30
    )} frames @ 30 FPS)
- **Verified Claims Active**: ${res.verifiedFactCount}
- **Unverified Claims Blocked**: ${res.blockedFactCount}

## Errors (${res.errors.length})
${res.errors.length ? res.errors.map((e) => `- ❌ ${e}`).join("\n") : "- None"}

## Warnings (${res.warnings.length})
${res.warnings.length ? res.warnings.map((w) => `- ⚠️ ${w}`).join("\n") : "- None"}
`;
    fs.writeFileSync(reportPath, md);
  }

  if (res.errors.length > 0) {
    process.exit(1);
  }
  console.log("  ✓ All fact checks, asset paths, and timeline constraints passed.");
}
