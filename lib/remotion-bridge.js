"use strict";

const path = require("path");
const fs = require("fs");
const { execFileSync } = require("child_process");
const { capture } = require("./capture");
const { buildAmbientBedWav, buildSceneSfxWav, presetToBgmStyle } = require("./audio");

const ROOT_DIR = path.resolve(__dirname, "..");

function isStoryboardSpec(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  if (Array.isArray(raw.scenes) && raw.scenes.some((s) => s && (s.scene_id || s.visual_type))) {
    return true;
  }
  return false;
}

// Convert legacy scenes.js array into a Remotion Storyboard object
function scenesToStoryboard(scenes, opts = {}) {
  let preset = "dark-premium";
  let projectName = opts.projectName || "Hackathon Technical Demo";
  for (const s of scenes) {
    if (s.card && s.card.preset) {
      preset = s.card.preset;
      break;
    }
  }
  for (const s of scenes) {
    if (s.card && s.card.title) {
      projectName = s.card.title;
      break;
    }
  }

  const sbScenes = scenes.map((s, idx) => {
    const sid = (s.name || `scene-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_");
    if (s.card) {
      const layout = s.card.layout || "hero";
      let visualType = "opening_title";
      if (idx === scenes.length - 1) visualType = "closing_summary";
      else if (layout === "metrics") visualType = "technical_validation";
      else if (layout === "steps") visualType = "development_roadmap";
      else if (layout === "compare") visualType = "problem_flow";
      else if (layout === "split" || layout === "terminal") visualType = "exploded_view";

      const items = Array.isArray(s.card.items) ? s.card.items : [];
      return {
        scene_id: sid,
        kicker: s.card.kicker || "TECHNICAL OVERVIEW",
        title: s.card.title || s.name,
        subtitle: s.card.sub || "",
        duration: s.duration || 4,
        narration: s.vo || "",
        visual_type: visualType,
        badges: items.length ? items : s.card.foot ? [s.card.foot] : undefined,
        footer: s.card.foot || undefined,
      };
    }

    return {
      scene_id: sid,
      kicker: "LIVE PROTOTYPE CAPTURE",
      title: s.title || s.name,
      subtitle: s.url || "",
      duration: s.duration || 6,
      narration: s.vo || "",
      visual_type: "real_footage_with_annotations",
      live_capture: {
        url: s.url,
        session: s.session,
        actions: s.actions || [],
      },
    };
  });

  return {
    project_name: projectName,
    preset,
    fps: 30,
    width: opts.width || 1920,
    height: opts.height || 1080,
    bgm: opts.bgm || false,
    scenes: sbScenes,
  };
}

async function runRemotionPipeline(inputPath, rawSpec, args) {
  const log = console.log;
  const storyboard = isStoryboardSpec(rawSpec)
    ? rawSpec
    : scenesToStoryboard(Array.isArray(rawSpec) ? rawSpec : rawSpec.scenes || [], args);

  // Resolve output path
  let outArg = (args.out || "output/final/presentation.mp4").replace(
    /^~(?=$|\/)/,
    require("os").homedir()
  );
  let outFile;
  let workDir;
  if (/\.mp4$/i.test(outArg)) {
    outFile = path.resolve(outArg);
    workDir = path.join(path.dirname(outFile), path.basename(outFile, ".mp4") + ".work");
  } else {
    workDir = path.resolve(outArg);
    outFile = args.scene
      ? path.join(workDir, `${args.scene}.mp4`)
      : path.join(workDir, "demo.mp4");
  }
  fs.mkdirSync(workDir, { recursive: true });
  fs.mkdirSync(path.dirname(outFile), { recursive: true });

  const sbStem = path.basename(inputPath, path.extname(inputPath)).replace(/-storyboard$/, "");
  const tempSbPath = path.join(workDir, `${sbStem}-storyboard.resolved.json`);
  const projectDir = path.dirname(path.dirname(path.resolve(inputPath)));

  // Auto-stage any assets from external projectDir into ROOT_DIR/public/ so Remotion staticFile() finds them
  for (const sc of storyboard.scenes || []) {
    for (const asset of sc.assets || []) {
      const dstPub = path.join(ROOT_DIR, "public", asset);
      if (!fs.existsSync(dstPub)) {
        const srcCandidates = [
          path.join(projectDir, "public", asset),
          path.join(projectDir, asset),
          path.resolve(process.cwd(), "public", asset),
          path.resolve(process.cwd(), asset),
        ];
        const foundSrc = srcCandidates.find((c) => fs.existsSync(c));
        if (foundSrc) {
          fs.mkdirSync(path.dirname(dstPub), { recursive: true });
          fs.copyFileSync(foundSrc, dstPub);
        }
      }
    }
  }

  fs.writeFileSync(tempSbPath, JSON.stringify(storyboard, null, 2));

  // Step 1: Fact & Schema Validation
  log("=== [Stage 1/4] Validating Facts, Storyboard & Assets ===");
  const stemFacts = path.join(ROOT_DIR, "project", `${sbStem}-facts.json`);
  const candidateFacts = path.join(projectDir, "project", "facts.json");
  const factsPath = args.facts
    ? path.resolve(args.facts)
    : fs.existsSync(stemFacts)
    ? stemFacts
    : fs.existsSync(candidateFacts)
    ? candidateFacts
    : path.join(ROOT_DIR, "project", "facts.json");

  execFileSync(
    "npx",
    ["tsx", path.join(ROOT_DIR, "scripts", "validate-facts.ts"), `--storyboard=${tempSbPath}`],
    {
      cwd: ROOT_DIR,
      stdio: "inherit",
      env: { ...process.env, FACTS_PATH: factsPath },
    }
  );

  if (args.check) {
    return outFile;
  }

  // Step 2: Hybrid Playwright Live Capture (if any scene has live_capture and isn't already cached)
  const pubFootageDir = path.join(ROOT_DIR, "public", "footage");
  fs.mkdirSync(pubFootageDir, { recursive: true });
  for (const s of storyboard.scenes) {
    const cachedMp4 = path.join(pubFootageDir, `live_${s.scene_id}.mp4`);
    if (s.live_capture && fs.existsSync(cachedMp4) && !args.recapture) {
      const rel = `footage/live_${s.scene_id}.mp4`;
      if (!s.assets || !s.assets.includes(rel)) {
        s.assets = [rel, ...(s.assets || [])];
      }
    }
  }
  const liveScenes = storyboard.scenes.filter(
    (s) =>
      s.live_capture &&
      (s.live_capture.url || s.live_capture.session) &&
      (args.recapture || !fs.existsSync(path.join(pubFootageDir, `live_${s.scene_id}.mp4`)))
  );
  if (liveScenes.length > 0) {
    log(`=== [Stage 2a/4] Capturing ${liveScenes.length} Live Prototype Scene(s) via Playwright ===`);
    const pwSpec = liveScenes.map((s) => ({
      name: s.scene_id,
      url: s.live_capture.url,
      session: s.live_capture.session,
      actions: s.live_capture.actions || [],
      vo: s.narration,
      duration: s.duration,
    }));
    const manifest = await capture(pwSpec, {
      outDir: workDir,
      width: storyboard.width || 1920,
      height: storyboard.height || 1080,
      headless: !args.headed,
      log,
    });
    const pubFootageDir = path.join(ROOT_DIR, "public", "footage");
    fs.mkdirSync(pubFootageDir, { recursive: true });
    for (const m of manifest) {
      if (m.error || !m.file) continue;
      const targetScene = storyboard.scenes.find((s) => s.scene_id === m.name);
      if (!targetScene) continue;
      const mp4Name = `live_${m.name}.mp4`;
      const dstMp4 = path.join(pubFootageDir, mp4Name);
      const trimArgs = m.range
        ? ["-ss", String(m.range[0]), "-to", String(m.range[1])]
        : m.trimStart > 0
        ? ["-ss", String(m.trimStart)]
        : [];
      execFileSync("ffmpeg", [
        "-y",
        "-loglevel",
        "error",
        ...trimArgs,
        "-i",
        m.file,
        "-vf",
        "scale=1280:720:flags=lanczos",
        "-r",
        "30",
        "-g",
        "15",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-pix_fmt",
        "yuv420p",
        dstMp4,
      ]);
      targetScene.assets = [`footage/${mp4Name}`, ...(targetScene.assets || [])];
      if ((!targetScene.animations || !targetScene.animations.length) && m.focus && m.focus.length) {
        targetScene.animations = m.focus.slice(0, 3).map((f, idx) => ({
          type: "highlight",
          target: `INTERACTION 0${idx + 1}`,
          text: `Live Action @ ${f.t.toFixed(1)}s`,
          start: Math.max(0.2, f.t - 0.2),
          duration: 1.8,
          x: Math.round((f.x / (storyboard.width || 1920)) * 100),
          y: Math.round((f.y / (storyboard.height || 1080)) * 100),
          w: 28,
          h: 26,
        }));
      }
    }
    fs.writeFileSync(tempSbPath, JSON.stringify(storyboard, null, 2));
  }

  if (args.dry) {
    log(`dry run complete -> ${workDir}`);
    return outFile;
  }

  // Step 3: Voice & Captions Pipeline
  log("=== [Stage 2/4] Synthesizing Narration & Frame-Accurate Captions ===");
  const voiceArgs = [
    path.join(ROOT_DIR, "scripts", "generate-voice.py"),
    `--storyboard=${tempSbPath}`,
    `--voice=${args.voice || "auto"}`,
    `--rate=${args.rate || "-2%"}`,
  ];
  if (args.lockDuration) voiceArgs.push("--lock-duration");
  execFileSync("python3", voiceArgs, { cwd: ROOT_DIR, stdio: "inherit" });
  execFileSync(
    "python3",
    [path.join(ROOT_DIR, "scripts", "generate-captions.py"), "--storyboard", tempSbPath],
    { cwd: ROOT_DIR, stdio: "inherit" }
  );

  // Sync updated audio_file & captions back to input storyboard if it was a JSON file
  const updatedSb = JSON.parse(fs.readFileSync(tempSbPath, "utf8"));
  if (/\.json$/i.test(inputPath) && fs.existsSync(inputPath)) {
    fs.writeFileSync(inputPath, JSON.stringify(updatedSb, null, 2) + "\n");
  }

  // Step 4: Remotion Deterministic Render
  log("=== [Stage 3/4] Rendering via Remotion Video Engine (1080p30 H.264) ===");
  const propsFile = path.join(workDir, "remotion.props.json");
  fs.writeFileSync(
    propsFile,
    JSON.stringify({
      storyboard: updatedSb,
      targetSceneId: args.scene || undefined,
    })
  );

  const rawRenderOut = args.bgm ? path.join(workDir, "remotion-base.mp4") : outFile;
  execFileSync(
    "npx",
    [
      "remotion",
      "render",
      "src/index.ts",
      "TechnicalPresentation",
      rawRenderOut,
      `--props=${propsFile}`,
      "--codec=h264",
      "--pixel-format=yuv420p",
      "--concurrency=12",
      "--log=error",
    ],
    { cwd: ROOT_DIR, stdio: "inherit" }
  );

  // Optional BGM Sidechain Mix + Procedural Foley SFX + Librosa Beat Analysis
  if (args.bgm) {
    const dur = parseFloat(
      execFileSync("ffprobe", [
        "-v",
        "quiet",
        "-show_entries",
        "format=duration",
        "-of",
        "csv=p=0",
        rawRenderOut,
      ]).toString()
    );
    const preset = updatedSb.preset || "dark-premium";
    const style =
      args.bgm === true || args.bgm === "auto"
        ? presetToBgmStyle(preset)
        : String(args.bgm);
    const bgmWav = buildAmbientBedWav(path.join(workDir, `bgm-${style}.wav`), dur, style);

    // Run Librosa beat-sync analysis on the synthesized BGM
    const beatsJson = path.join(ROOT_DIR, "public", "audio", "beats.json");
    const venvPy = path.join(ROOT_DIR, ".venv", "bin", "python");
    if (fs.existsSync(venvPy)) {
      try {
        execFileSync(
          venvPy,
          [path.join(ROOT_DIR, "scripts", "beat-sync.py"), "--audio", bgmWav, "--out", beatsJson],
          { cwd: ROOT_DIR, stdio: "inherit" }
        );
      } catch {
        // non-fatal
      }
    }

    // Build global transition & callout Foley SFX track
    const globalSfxEvents = [];
    let tCursor = 0;
    for (const sc of updatedSb.scenes || []) {
      if (tCursor > 0.1) globalSfxEvents.push({ type: "whoosh", t: +tCursor.toFixed(2) });
      for (const anim of sc.animations || []) {
        globalSfxEvents.push({
          type: anim.type === "highlight" ? "click" : "whoosh",
          t: +(tCursor + (anim.start || 0.5)).toFixed(2),
        });
      }
      tCursor += sc.duration || 4;
    }
    const sfxWav = path.join(workDir, "foley-sfx.wav");
    buildSceneSfxWav(sfxWav, dur, globalSfxEvents);

    log(`  🎵 Mixing Foley SFX + sidechain-ducked BGM ('${style}') -> ${outFile}`);
    execFileSync("ffmpeg", [
      "-y",
      "-loglevel",
      "error",
      "-i",
      rawRenderOut,
      "-i",
      bgmWav,
      "-i",
      sfxWav,
      "-filter_complex",
      `[0:a]aresample=48000[vo];` +
        `[2:a]aresample=48000,atrim=0:${dur.toFixed(2)},volume=0.55[sfx];` +
        `[vo][sfx]amix=inputs=2:duration=first:dropout_transition=0:weights='1 0.65',asplit=2[vosfx1][vosfx2];` +
        `[1:a]aresample=48000,atrim=0:${dur.toFixed(2)},volume=0.20[bgm];` +
        `[bgm][vosfx1]sidechaincompress=threshold=0.03:ratio=5:attack=45:release=380[ducked];` +
        `[vosfx2][ducked]amix=inputs=2:duration=first:dropout_transition=0:weights='1 0.65'[a]`,
      "-map",
      "0:v",
      "-map",
      "[a]",
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-b:a",
      "160k",
      outFile,
    ]);
  }

  log(`\n  done → ${outFile}`);
  return outFile;
}

module.exports = {
  isStoryboardSpec,
  scenesToStoryboard,
  runRemotionPipeline,
};
