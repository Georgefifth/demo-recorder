// DoseWise — InfinityX Global Hackathon 2K26 demo
// Records against localhost:3000 so the live AI path shows on camera.
// The seed-jump trick (exec localStorage → reload → "Continue") lets later
// scenes skip the scan wait.

const SEED = `localStorage.setItem('dosewise.meds.v1', JSON.stringify([
  {id:'m0',generic:'warfarin',strength:'5 mg',sig:'take one tablet by mouth once daily',quantity:'30 tablets'},
  {id:'m1',generic:'ibuprofen',strength:'200 mg',sig:'take one tablet every 6 hours as needed',quantity:'100 tablets'},
  {id:'m2',generic:'lisinopril',strength:'10 mg',sig:'take one tablet by mouth once daily',quantity:'90 tablets'},
  {id:'m3',generic:'simvastatin',strength:'20 mg',sig:'take one tablet by mouth at bedtime',quantity:'30 tablets'},
  {id:'m4',generic:'tylenol pm',strength:'500/25 mg',sig:'take one caplet at bedtime as needed',quantity:'24 caplets'},
  {id:'m5',generic:'acetaminophen',strength:'500 mg',sig:'take one tablet as needed for pain',quantity:'100 tablets'}
]))`;

module.exports = [
  {
    name: "title",
    card: {
      title: "DoseWise",
      kicker: "InfinityX Global Hackathon 2K26",
      sub: "Photograph your meds — get the whole picture, safely",
      foot: "georgefifth.github.io/dosewise · MIT",
      preset: "swiss",
      accent: "#0d9488",
    },
    duration: 4,
    vo: "Meet DoseWise. One and a half million people are harmed by medication errors every year — because nobody sees all the meds at once.",
  },
  {
    name: "scan",
    url: "http://localhost:3000",
    actions: [
      { type: "waitFor", sel: "text=Scan all 4", timeout: 15000 },
      { type: "wait", ms: 1200 },
      { type: "click", sel: "text=Scan all 4" },
      { type: "waitFor", sel: "text=Check the camera", timeout: 150000 },
      { type: "wait", ms: 1800 },
    ],
    vo: "Photograph the pill bottles — a vision model reads every label, live. No typing, no dropdowns. And before anything is analyzed, you check the camera's work, because the safety check is only as good as this list.",
  },
  {
    name: "results",
    url: "http://localhost:3000",
    actions: [
      { type: "exec", js: SEED },
      { type: "goto", url: "http://localhost:3000" },
      { type: "waitFor", sel: "text=Continue with your saved list", timeout: 10000 },
      { type: "click", sel: "text=Continue with your saved list" },
      { type: "waitFor", sel: "text=Analyze my medications", timeout: 10000 },
      { type: "click", sel: "text=Analyze my medications" },
      { type: "waitFor", sel: "text=Your medication picture", timeout: 120000 },
      { type: "scrollIntoView", sel: "text=Bleeding risk" },
      { type: "wait", ms: 2500 },
      { type: "scrollIntoView", sel: "text=double dose" },
      { type: "wait", ms: 2500 },
      { type: "scrollIntoView", sel: "text=Today's doses" },
      { type: "click", sel: "input[type=checkbox] >> nth=0" },
      { type: "wait", ms: 1200 },
      { type: "scrollIntoView", sel: "text=Your daily schedule" },
      { type: "wait", ms: 2200 },
      { type: "scrollIntoView", sel: "#wallet-card" },
      { type: "wait", ms: 2500 },
    ],
    vo: "A curated rule table — not the AI — catches warfarin plus ibuprofen as a major bleeding risk, and a hidden acetaminophen double-dose inside the combination pills. Then it builds your day: a checklist you can tick off, a schedule grid, calendar reminders in one click, and a wallet card for every doctor visit. No account, nothing leaves the device.",
  },
  {
    name: "endcard",
    card: {
      title: "DoseWise",
      kicker: "no account · auditable rules · works offline",
      foot: "georgefifth.github.io/dosewise · github.com/Georgefifth/dosewise · MIT",
      preset: "swiss",
      accent: "#0d9488",
    },
    duration: 3.5,
    vo: "DoseWise — open source, MIT licensed. The live demo and the code are below.",
  },
];
