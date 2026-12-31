/* Product reels. Each beat carries data: {name, litres, body, trim, copper, features, was, now}. */
"use strict";

const rupees = (n) => "₹" + n.toLocaleString("en-IN");
const words = (text, x, y, size, fill = "#fff", extra = "") =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-family="Nirmala UI" font-weight="700" font-size="${size}" fill="${fill}" ${extra}>${text}</text>`;

/** A generic wall purifier. It illustrates the offer; it is not a picture of the actual model. */
function machine(p, t) {
  const level = 0.55 + wave(t, 1.3) * 0.04;
  return `<g filter="url(#shadow)"><path d="M-215 -330 Q-215 -380 -165 -380 H165 Q215 -380 215 -330 V300 Q215 350 165 350 H-165 Q-215 350 -215 300Z" fill="${p.body}" ${ink(9)}/></g>
    <rect x="-215" y="-270" width="430" height="24" fill="${p.trim}"/>
    <rect x="-150" y="-220" width="300" height="300" rx="34" fill="#dff3ff" ${ink(7)}/>
    <rect x="-143" y="${73 - 286 * level}" width="286" height="${286 * level}" rx="24" fill="url(#water)"/>${bubbles(t, 9, -130, 130, 73 - 286 * level, 60)}
    <path d="M-120 -190 v220" stroke="#fff" stroke-width="20" stroke-linecap="round" opacity="0.55"/>
    <circle cx="-42" cy="135" r="17" fill="#4cc36b" opacity="${0.5 + 0.5 * Math.abs(wave(t, 3))}" ${ink(4)}/><circle cx="6" cy="135" r="17" fill="#1d9bf0" ${ink(4)}/><circle cx="54" cy="135" r="17" fill="#ffc83d" ${ink(4)}/>
    <rect x="-70" y="200" width="140" height="44" rx="22" fill="url(#steel)" ${ink(6)}/><rect x="-18" y="238" width="36" height="66" rx="8" fill="url(#steel)" ${ink(6)}/>
    ${p.copper ? `<rect x="-215" y="300" width="430" height="26" fill="#c8742f"/>` : ""}
    <path d="M150 -360 Q190 -340 190 -290 V280" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" opacity="0.25"/>`;
}

const stage = (t, a, b) =>
  `<linearGradient id="p${a.slice(1)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>${bg("p" + a.slice(1))}` +
  Array.from({ length: 14 }, (_, i) => `<path d="M0 0 L-80 -1500 L80 -1500Z" transform="translate(540 850) rotate(${i * 25.7 + t * 5})" fill="#fff" opacity="0.06"/>`).join("") +
  bubbles(t, 16, 0, 1080, 200, 1800);

const illustrationNote = (x, y) => at(x, y, 1, chip("चित्र केवल समझाने के लिए", "#4a5560", "#fff", 28));

function sceneProduct(t, d, m, beat) {
  const p = beat.data;
  const glass = at(860, 1270, pop(t, 1), glassOfWater(150, 210, 0.3 + 0.5 * prog(t, 1, d), t));
  return stage(t, "#0a2a52", "#1d7fc4") + `<ellipse cx="460" cy="1265" rx="330" ry="52" fill="#dff3ff" ${ink(7)}/>` +
    at(460, 870 + (1 - out(prog(t, 0, 0.7))) * -900 + wave(t, 1.6) * 8, 1.05, machine(p, t)) + glass +
    label(p.name, 540, 320, t, 0.3, "#0b5e93", 56) + label(`${p.litres} लीटर क्षमता`, 540, 440, t, 0.8, "#c9820a", 46) +
    at(880, 640 + wave(t, 2) * 12, pop(t, 1.3), `<circle r="105" fill="#ffe23d" ${ink(8)}/>${words("नया", 0, -8, 52, INK)}${words("ऑफ़र", 0, 54, 52, INK)}`, 10) +
    illustrationNote(540, 1345);
}

function sceneFeatures(t, d, m, beat) {
  const p = beat.data;
  const cards = p.features.map((f, i) => {
    const x = i % 2 ? 790 : 290, y = 860 + Math.floor(i / 2) * 200;
    return at(x, y + wave(t, 2, i) * 6, pop(t, 0.4 + i * 0.45), `<g filter="url(#shadow)"><rect x="-230" y="-80" width="460" height="160" rx="36" fill="#fff" stroke="#22c1f1" stroke-width="9"/></g>
      <circle cx="-160" r="42" fill="#0b5e93"/><path d="M-180 2 l14 15 28 -32" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
      ${words(f, 50, 16, 40, INK)}`);
  }).join("");
  return stage(t, "#06403a", "#2aa893") + at(540, 510 + wave(t, 1.6) * 8, 0.62 * out(prog(t, 0, 0.5)), machine(p, t)) + cards +
    label(p.name, 540, 215 + 75, t, 0.1, "#063b36", 40);
}

function scenePrice(t, d, m, beat) {
  const p = beat.data;
  const burst = Array.from({ length: 24 }, (_, i) => `<path d="M0 -175 L20 -130 -20 -130Z" transform="rotate(${i * 15 + t * 30})" fill="#ffe23d"/>`).join("");
  const strike = smooth(prog(t, 0.9, 0.5));
  const counting = Math.round(lerp(p.was, p.now, out(prog(t, 1.3, 0.9))) / 100) * 100;
  return stage(t, "#7a1f10", "#ff8a1f") +
    at(540, 640, pop(t, 0.2), `<g filter="url(#shadow)"><rect x="-400" y="-150" width="800" height="490" rx="56" fill="#fff" ${ink(9)}/></g>
      ${words("पहले", -170, -40, 52, "#6b7280")}<text x="90" y="-30" text-anchor="middle" font-family="Arial" font-weight="700" font-size="92" fill="#6b7280">${rupees(p.was)}</text>
      <path d="M-70 -62 h${320 * strike}" stroke="#e8453c" stroke-width="14" stroke-linecap="round"/>
      ${words("ऑफ़र क़ीमत", 0, 75, 56, "#0b5e93")}<text y="265" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="200" fill="#0b5e93">${rupees(counting)}</text>`) +
    at(300, 1190, pop(t, 2), `${burst}<circle r="150" fill="#1d8a4a" ${ink(8)}/>${words("फ़्री", 0, -12, 80)}${words("इंस्टॉलेशन", 0, 66, 46)}`, -8) +
    at(790, 1150 + wave(t, 1.6) * 8, 0.52 * pop(t, 0.6), machine(p, t)) + contactCard(t);
}

Object.assign(STAGE, {
  product: [sceneProduct, 1.08, 1.0, 460, 900],
  features: [sceneFeatures, 1.0, 1.04, 540, 850],
  price: [scenePrice, 1.0, 1.04, 540, 700],
});
