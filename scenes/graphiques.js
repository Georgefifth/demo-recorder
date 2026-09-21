// Don't Take the Bait — Graphiques 2026 demo video
const A = "/home/yap/Hack/Graphiques/assets";
module.exports = [
  { name: "cover", card: { image: `${A}/s1.png` }, duration: 4,
    vo: "Phishing steals billions every year. We turned the real dataset into a card game." },
  { name: "problem", card: { image: `${A}/s2.png` }, duration: 5,
    vo: "Schools still teach check the padlock. But when we ran forty signals against five thousand real phishing URLs, sixty-one percent looked perfectly clean." },
  { name: "data", card: { image: `${A}/s3.png` }, duration: 5,
    vo: "The tells nobody teaches: phishing hiding on trusted hosting, homoglyphs and doubled letters, bait words in five languages, machine-made domains." },
  { name: "product", card: { image: `${A}/s4.png` }, duration: 4,
    vo: "So we made the deck. Forty cards, each cut from a real pattern. Guess bait or safe, flip for the tell." },
  { name: "play", url: "file:///home/yap/Hack/Graphiques/cards.html",
    actions: [
      { type: "waitFor", sel: "#card-0" },
      { type: "click", sel: "#card-0" },
      { type: "wait", ms: 1100 },
      { type: "click", sel: "#card-5" },
      { type: "wait", ms: 1100 },
      { type: "click", sel: "#card-2" },
      { type: "wait", ms: 1400 },
    ],
    vo: "Watch a round. Show the URL, the room votes, flip — the tell is on the back and the stat is in the guide." },
  { name: "impact", card: { image: `${A}/s6.png` }, duration: 4,
    vo: "Zero cost to print. Fifteen minutes a round. And the post-quiz measures accuracy, not just awareness." },
  { name: "cta", card: { image: `${A}/s7.png` }, duration: 3.5,
    vo: "Don't take the bait. Print the deck. Play a round. Teach the tell." },
];
