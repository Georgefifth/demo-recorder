// scenes/gitquest.js — GitQuest demo for Beginner's Paradise (FirstCommit).
// Arc: cover → problem → live playthrough (boot → level 1 → level 2) →
// mistake/safety net → real merge conflict → resolution → internals → CTA.
// session "app" keeps the page alive; slide cards render as overlays on it.
// VO is deliberately long-form; clip timings are stretched to match so the
// frame keeps moving instead of freeze-holding.
const path = require("node:path");
const assets = process.env.GITQUEST_ASSETS_DIR || path.join(__dirname, "assets", "gitquest");
module.exports = [
  { name: "cover", duration: 12,
    card: { image: path.join(assets, "s-cover.png") },
    vo: "GitQuest — a game where you learn Git by actually playing it. No videos, no flashcards: you type real commands, and your history draws itself. Built for the FirstCommit hackathon." },

  { name: "problem", duration: 17,
    card: { image: path.join(assets, "s-problem.png") },
    vo: "Every developer remembers their first week with Git. Tutorials hand you commands to memorize — not a mental model. One wrong flag, and the terminal turns into a wall of red. So beginners learn to fear the very tool they'll use every day." },

  // ── live: session keeps one continuous playthrough ──
  { name: "boot", session: "app",
    url: "https://georgefifth.github.io/gitquest/?unlock",
    actions: [
      { type: "wait", ms: 4200 },                       // let the BIOS boot log play
      { type: "click", sel: "#boot-screen" },
      { type: "waitFor", sel: ".tl-commit" },
      { type: "wait", ms: 7500 },                       // let the timeline breathe
    ],
    vo: "This is GitQuest. Eleven levels laid out like a commit timeline — each one is a little piece of history you have to recreate. The target graph sits up top; yours is drawn below it." },

  { name: "level1", session: "app",
    actions: [
      { type: "click", sel: ".tl-commit >> nth=0" },
      { type: "waitFor", sel: "#term-in" },
      { type: "type", sel: "#term-in", text: "git init\n", delay: 140 },
      { type: "wait", ms: 5500 },                       // modal + confetti
    ],
    vo: "Level one is a single keystroke of courage: git init. The moment the repository exists, the graph wakes up — and the level is already done." },

  { name: "level2", session: "app",
    actions: [
      { type: "click", sel: "#btn-next" },
      { type: "waitFor", sel: "#term-in" },
      { type: "type", sel: "#term-in",
        text: "touch README.md\ngit add README.md\ngit commit -m \"first commit\"\n", delay: 115 },
      { type: "wait", ms: 4500 },
    ],
    vo: "And the loop never changes: touch, add, commit. Watch the right side — every command draws itself on the graph the instant it lands. The graph isn't decoration; it is the lesson." },

  // ── the safety net: mistakes are first-class ──
  { name: "mistake", session: "app",
    actions: [
      { type: "click", sel: "#btn-tomap" },
      { type: "waitFor", sel: ".tl-commit" },
      { type: "click", sel: ".tl-commit >> nth=6" },    // conflict resolution
      { type: "waitFor", sel: "#term-in" },
      { type: "type", sel: "#term-in",
        text: "touch oops.txt\ngit add oops.txt\ngit commit -m \"oops\"\n", delay: 95 },
      { type: "wait", ms: 6500 },                       // diverge warning shows
    ],
    vo: "Now jump ahead to level seven — but first, watch this. Commit to the wrong place and the game doesn't just fail silently: it warns you that this history can't grow into the target anymore. That's a real check against the goal, not a scripted message." },

  { name: "undo", session: "app",
    actions: [
      { type: "type", sel: "#term-in", text: "undo\n", delay: 220 },
      { type: "wait", ms: 7500 },
    ],
    vo: "And undo just pops the commit off — even the root commit. In GitQuest a wrong turn costs you nothing, which is exactly the safety a beginner needs to experiment." },

  { name: "conflict", session: "app",
    actions: [
      { type: "type", sel: "#term-in", text: "git merge tuning\n", delay: 150 },
      { type: "wait", ms: 10000 },                      // CONFLICT output + graph
    ],
    vo: "Then the payoff: a real merge conflict — the thing that makes grown developers sweat. Two branches edited the same line, Git refuses to pick a winner, and the graph shows you exactly where you stand." },

  { name: "resolve", session: "app",
    actions: [
      { type: "type", sel: "#term-in", text: "cat config.txt\n", delay: 120 },
      { type: "wait", ms: 2200 },                       // markers visible
      { type: "type", sel: "#term-in",
        text: "echo \"v2\" > config.txt\ngit add config.txt\ngit commit -m \"merge tuning\"\n", delay: 95 },
      { type: "wait", ms: 8000 },                       // merge commit + modal
    ],
    vo: "Look at the markers Git left behind — then the ritual: rewrite the file, stage it, commit. The merge lands with two parents, the graph ties the knot, and the level accepts it — because here, any valid history wins, not just the official script." },

  { name: "sandbox", session: "app",
    actions: [
      { type: "click", sel: "#btn-tomap" },
      { type: "waitFor", sel: ".tl-commit" },
      { type: "click", sel: "#btn-sandbox" },
      { type: "waitFor", sel: "#term-in" },
      { type: "type", sel: "#term-in",
        text: "touch a.md\ngit add a.md\ngit commit -m \"base\"\ngit switch -c exp\ntouch b.md\ngit add b.md\ngit commit -m \"x\"\ngit switch main\ntouch c.md\ngit add c.md\ngit commit -m \"y\"\n", delay: 55 },
      { type: "wait", ms: 5000 },                       // diverged graph drawn
    ],
    vo: "And after the credits, a sandbox with every command unlocked — a real repository to break, rebuild, and rewire until the muscle memory sticks. No target, no par. Just you and the graph." },

  // ── internals + CTA as overlays on the live page ──
  { name: "inside", session: "app", duration: 17,
    card: { image: path.join(assets, "s-inside.png") },
    vo: "Under the hood is a real state machine — staging, merge bases, conflict markers, rebases, a fake remote — in plain JavaScript with zero dependencies. And it tests itself: eighty-two automated checks, including a headless browser that plays all eleven levels end to end." },

  { name: "cta", session: "app", duration: 13,
    card: { image: path.join(assets, "s-cta.png") },
    vo: "GitQuest is live right now — eleven levels, a sandbox, and a graph that finally makes Git visible. Go break something. You can always undo." },
];
