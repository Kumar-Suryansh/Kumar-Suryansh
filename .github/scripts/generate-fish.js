// Generates profile-fish/fish-eating-empty-days.svg
// A fish swims over your contribution grid and eats ONLY the empty days.
const fs = require("fs");

const login = process.env.USERNAME;
const token = process.env.GITHUB_TOKEN;

const LEVELS = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const SIZE = 11, STEP = 14, PAD = 24;
const SEC_PER_CELL = 0.05; // swim speed
const PAUSE = 2.5;         // seconds to rest before the loop restarts

async function getWeeks() {
  const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{contributionLevel weekday}}}}}}`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { login } }),
  });
  const json = await res.json();
  if (!json.data || !json.data.user) throw new Error("GraphQL error: " + JSON.stringify(json));
  return json.data.user.contributionsCollection.contributionCalendar.weeks;
}

(async () => {
  const weeks = await getWeeks();
  const grid = {};
  weeks.forEach((wk, w) =>
    wk.contributionDays.forEach((day) => {
      grid[`${w},${day.weekday}`] = LEVELS[day.contributionLevel];
    })
  );

  // Fish route: row by row, zig-zagging (left->right, then right->left ...)
  const route = [];
  for (let d = 0; d < 7; d++) {
    const order = [...Array(weeks.length).keys()];
    if (d % 2) order.reverse();
    for (const w of order) if (grid[`${w},${d}`] !== undefined) route.push({ w, d, level: grid[`${w},${d}`] });
  }

  const N = route.length;
  const move = N * SEC_PER_CELL;
  const T = move + PAUSE;
  const moveFrac = move / T;
  const tAt = (i) => ((i / Math.max(N - 1, 1)) * moveFrac).toFixed(5);

  const W = PAD * 2 + weeks.length * STEP;
  const H = PAD * 2 + 7 * STEP;
  const cx = (w) => PAD + w * STEP + SIZE / 2;
  const cy = (d) => PAD + d * STEP + SIZE / 2;

  let cells = "";
  route.forEach((p, i) => {
    const x = PAD + p.w * STEP, y = PAD + p.d * STEP;
    if (p.level > 0) {
      cells += `<rect x="${x}" y="${y}" width="${SIZE}" height="${SIZE}" rx="2" class="l${p.level}"/>`;
    } else {
      const t = Number(tAt(i));
      const t2 = Math.min(t + 0.0008, 1).toFixed(5);
      cells += `<rect x="${x}" y="${y}" width="${SIZE}" height="${SIZE}" rx="2" class="l0">` +
        `<animate attributeName="opacity" values="1;1;0;0" keyTimes="0;${t.toFixed(5)};${t2};1" dur="${T}s" repeatCount="indefinite"/></rect>`;
    }
  });

  const keyTimes = route.map((_, i) => tAt(i)).concat("1").join(";");
  const moveVals = route.map((p) => `${cx(p.w)} ${cy(p.d)}`).concat(`${cx(route[N - 1].w)} ${cy(route[N - 1].d)}`).join(";");
  const flipVals = route.map((p) => (p.d % 2 ? "-1 1" : "1 1")).concat(route[N - 1].d % 2 ? "-1 1" : "1 1").join(";");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<style>
.bg{fill:#f6f8fa}.l0{fill:#b6e3ff}.l1{fill:#9be9a8}.l2{fill:#40c463}.l3{fill:#30a14e}.l4{fill:#216e39}
@media (prefers-color-scheme: dark){.bg{fill:#0d1117}.l0{fill:#1f4e79}.l1{fill:#0e4429}.l2{fill:#006d32}.l3{fill:#26a641}.l4{fill:#39d353}}
</style>
<rect class="bg" width="${W}" height="${H}" rx="12"/>
${cells}
<g>
  <animateTransform attributeName="transform" type="translate" calcMode="linear" dur="${T}s" repeatCount="indefinite" keyTimes="${keyTimes}" values="${moveVals}"/>
  <g>
    <animateTransform attributeName="transform" type="scale" calcMode="discrete" dur="${T}s" repeatCount="indefinite" keyTimes="${keyTimes}" values="${flipVals}"/>
    <polygon points="-7,0 -16,-6 -16,6" fill="#ff6b6b"/>
    <ellipse cx="0" cy="0" rx="9" ry="5.5" fill="#ff9f43"/>
    <circle cx="4" cy="-1.5" r="1.6" fill="#fff"/><circle cx="4.5" cy="-1.5" r="0.8" fill="#111"/>
  </g>
</g>
</svg>`;

  fs.mkdirSync("profile-fish", { recursive: true });
  fs.writeFileSync("profile-fish/fish-eating-empty-days.svg", svg);
  console.log(`Fish SVG written (${N} days, ${T.toFixed(1)}s loop)`);
})().catch((e) => { console.error(e); process.exit(1); });
