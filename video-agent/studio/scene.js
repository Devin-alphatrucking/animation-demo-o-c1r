/* Animated scenes. Every frame is a pure function of time, so nothing flickers or drifts between renders. */
"use strict";

const W = 1080, H = 1920, INK = "#33201a";
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const prog = (t, start, dur) => clamp((t - start) / dur);
const smooth = (k) => k * k * (3 - 2 * k);
const out = (k) => 1 - Math.pow(1 - k, 3);
const back = (k) => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2);
const pop = (t, start, dur = 0.5) => (t < start ? 0 : back(prog(t, start, dur)));
const wave = (t, speed, phase = 0) => Math.sin(t * speed + phase);
const at = (x, y, s, inner, rot = 0, opacity = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" opacity="${opacity}">${inner}</g>`;
const ink = (w = 6) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

const grad = (id, a, b, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

const DEFS = `<defs>
${grad("skin", "#f3c196", "#d8946a", 0.6)}${grad("hair", "#4a2c22", "#1f100c", 0.4)}${grad("kurta", "#ffd24a", "#f09c12", 0.5)}
${grad("jeans", "#4f7ec2", "#2c4a82")}${grad("steel", "#f4f8fb", "#8fa3b3")}${grad("water", "#7fe0ff", "#1488d8")}
${grad("wall", "#ffe9c9", "#ffcf9a")}${grad("wood", "#c98a55", "#8e5630")}${grad("sky", "#7fd3ff", "#e8f8ff")}
${grad("night", "#123a73", "#2f8fd6")}${grad("teal", "#0d6b63", "#57c7b5")}${grad("plum", "#40187c", "#9a6ad6")}
${grad("sun", "#ff7a1a", "#ffc45c")}${grad("glass", "#ffffff", "#bfe6fb", 1, 0)}
<radialGradient id="glow"><stop offset="0" stop-color="#fff" stop-opacity="0.75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<filter id="shadow" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#000" flood-opacity="0.28"/></filter>
</defs>`;

const bg = (id) => `<rect x="-200" y="-200" width="${W + 400}" height="${H + 400}" fill="url(#${id})"/>`;
const floorShadow = (x, y, rx) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * 0.14}" fill="#000" opacity="0.18"/>`;
const drop = (fill = "url(#water)") =>
  `<path d="M0 -62 C 24 -24 42 2 42 24 A42 42 0 0 1 -42 24 C -42 2 -24 -24 0 -62Z" fill="${fill}" ${ink(5)}/><ellipse cx="-15" cy="16" rx="8" ry="15" fill="#fff" opacity="0.65"/>`;
const bubbles = (t, n, x0, x1, y0, y1, colour = "#fff") =>
  Array.from({ length: n }, (_, i) => {
    const k = ((t * (0.05 + (i % 5) * 0.012) + i * 0.137) % 1 + 1) % 1;
    const x = lerp(x0, x1, ((i * 0.618) % 1)) + wave(t, 1.6, i) * 14;
    return `<circle cx="${x}" cy="${lerp(y1, y0, k)}" r="${6 + (i % 4) * 4}" fill="${colour}" opacity="${0.4 * Math.sin(Math.PI * k)}"/>`;
  }).join("");

/* ---------- character ---------- */

/** A limb with an outline: a dark thick stroke under a coloured one. */
const limb = (d, colour, width) =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${width + 11}" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** angles in degrees, 0 = straight down, positive = outwards. */
function arm(side, upper, fore, sleeve = "#f7ab20") {
  const sx = side * 112, sy = 200;
  const rad = (d) => (d * Math.PI) / 180;
  const ex = sx + side * Math.sin(rad(upper)) * 130, ey = sy + Math.cos(rad(upper)) * 130;
  const hx = ex + side * Math.sin(rad(fore)) * 125, hy = ey + Math.cos(rad(fore)) * 125;
  const hand = `<g transform="translate(${hx} ${hy}) rotate(${-side * fore})"><path d="M-24 -6 C -30 30 -14 52 6 50 C 28 48 30 20 22 -6Z" fill="url(#skin)" ${ink(5)}/><path d="M22 4 q 22 4 20 24" fill="none" ${ink(9)}/><path d="M-8 30 v16 M8 30 v16" fill="none" ${ink(4)}/></g>`;
  return limb(`M${sx} ${sy} L${ex} ${ey}`, sleeve, 56) + limb(`M${ex} ${ey} L${hx} ${hy}`, "#e3a072", 38) + hand;
}

/**
 * Meera. Origin is the centre of her face.
 * o: t, mouth 0..1, mood "happy"|"wow"|"think"|"worry", look -1..1, armL [upper, fore], armR [upper, fore], legs
 */
function meera(o) {
  const t = o.t, mood = o.mood || "happy", look = o.look || 0;
  const phase = (t + 0.4) % 3.1;
  const blink = phase < 0.14 ? 1 - Math.abs(phase - 0.07) / 0.07 : 0;
  const breathe = wave(t, 2.1) * 3;
  const tilt = wave(t, 1.1) * 2.2 + (mood === "think" ? 7 : 0);
  const mouthOpen = o.mouth || 0;

  const eye = (x) => {
    const ry = (mood === "wow" ? 31 : 26) * (1 - blink);
    if (ry < 4) return `<path d="M${x - 24} 2 q24 14 48 0" fill="none" ${ink(7)}/>`;
    return `<ellipse cx="${x}" cy="0" rx="23" ry="${ry}" fill="#fff" ${ink(4)}/>` +
      `<ellipse cx="${x + look * 8}" cy="${mood === "think" ? -6 : 3}" rx="13" ry="${Math.min(16, ry - 3)}" fill="#4a2a18"/>` +
      `<circle cx="${x + look * 8 + 5}" cy="${mood === "think" ? -12 : -3}" r="5.5" fill="#fff"/>` +
      `<path d="M${x - 27} ${-ry + 4} q27 -16 54 0" fill="none" ${ink(7)}/>`;
  };
  const browY = mood === "wow" ? -66 : mood === "worry" ? -50 : -54;
  const brow = (x, dir) => {
    const inner = mood === "worry" ? -14 : mood === "think" && dir > 0 ? -16 : 0;
    return `<path d="M${x - 28} ${browY + (dir > 0 ? inner : 0)} Q${x} ${browY - 14} ${x + 28} ${browY + (dir < 0 ? inner : 0)}" fill="none" ${ink(9)}/>`;
  };

  let mouth;
  if (mouthOpen > 0.08 || mood === "wow") {
    const h = mood === "wow" && mouthOpen <= 0.08 ? 24 : 8 + mouthOpen * 34;
    const w = mood === "wow" && mouthOpen <= 0.08 ? 20 : 31 - mouthOpen * 6;
    mouth = `<ellipse cx="0" cy="${66 + h * 0.3}" rx="${w}" ry="${h}" fill="#7a1f26" ${ink(5)}/><ellipse cx="0" cy="${66 + h * 0.3 + h * 0.52}" rx="${w * 0.55}" ry="${h * 0.36}" fill="#f07b86"/>`;
  } else if (mood === "happy") {
    mouth = `<path d="M-36 58 Q0 70 36 58 Q22 98 0 98 Q-22 98 -36 58Z" fill="#7a1f26" ${ink(5)}/><path d="M-29 63 Q0 72 29 63 L25 73 Q0 80 -25 73Z" fill="#fff"/>`;
  } else {
    mouth = `<path d="M-24 ${mood === "worry" ? 76 : 70} q24 ${mood === "worry" ? -16 : 4} 48 0" fill="none" ${ink(7)}/>`;
  }

  const legs = o.skirt ? `<path d="M-140 460 L-200 724 Q0 756 200 724 L140 460Z" fill="${o.skirt}" ${ink(6)}/><path d="M-192 690 Q0 722 192 690" fill="none" stroke="#ffd24a" stroke-width="18"/><path d="M-50 500 L-76 700 M50 500 L76 700 M0 505 v212" fill="none" stroke="#000" stroke-opacity="0.18" stroke-width="10" stroke-linecap="round"/>` : o.legs === false ? "" :
    limb("M-52 460 L-58 700", "url(#jeans)", 74) + limb("M52 460 L58 700", "url(#jeans)", 74) +
    `<path d="M-104 694 h80 v34 h-100 q-4 -30 20 -34Z M104 694 h-80 v34 h100 q4 -30 -20 -34Z" fill="#fff" ${ink(6)}/>`;

  const body = `<g transform="translate(0 ${breathe})">
    <path d="M-116 188 C -60 150 60 150 116 188 L150 500 Q0 540 -150 500Z" fill="${o.kurta || "url(#kurta)"}" ${ink(6)}/>
    <path d="M-40 162 L0 232 L40 162" fill="#fff3cf" ${ink(5)}/><path d="M0 232 v120" fill="none" ${ink(4)}/>
    <circle cx="0" cy="268" r="6" fill="${INK}"/><circle cx="0" cy="308" r="6" fill="${INK}"/>
    <path d="M70 200 C 96 300 100 400 112 490" fill="none" stroke="#000" stroke-opacity="0.12" stroke-width="34" stroke-linecap="round"/>
  </g>`;

  const head = `<g transform="translate(0 ${breathe * 0.6}) rotate(${tilt} 0 130)">
    <path d="M-168 90 C -200 -80 -130 -190 0 -190 C 130 -190 200 -80 168 90 C 160 140 110 150 96 120 L-96 120 C -110 150 -160 140 -168 90Z" fill="url(#hair)" ${ink(6)}/>
    <rect x="-32" y="90" width="64" height="84" rx="22" fill="#cf8b62" ${ink(5)}/>
    <ellipse cx="-124" cy="18" rx="22" ry="32" fill="url(#skin)" ${ink(5)}/><ellipse cx="124" cy="18" rx="22" ry="32" fill="url(#skin)" ${ink(5)}/>
    <circle cx="-126" cy="50" r="9" fill="#ffd24a" ${ink(3)}/><circle cx="126" cy="50" r="9" fill="#ffd24a" ${ink(3)}/>
    <path d="M-122 -20 C -122 -130 122 -130 122 -20 C 122 74 66 134 0 134 C -66 134 -122 74 -122 -20Z" fill="url(#skin)" ${ink(6)}/>
    <ellipse cx="-74" cy="52" rx="26" ry="15" fill="#e8605a" opacity="0.32"/><ellipse cx="74" cy="52" rx="26" ry="15" fill="#e8605a" opacity="0.32"/>
    ${eye(-50)}${eye(50)}${brow(-50, -1)}${brow(50, 1)}
    <g display="${o.glasses === false ? "none" : "inline"}"><g fill="#bfe9ff" fill-opacity="0.12" ${ink(7)}><circle cx="-50" cy="0" r="41"/><circle cx="50" cy="0" r="41"/></g>
    <path d="M-9 -6 q9 -10 18 0" fill="none" ${ink(7)}/><path d="M-76 -18 l18 -12 M24 -18 l18 -12" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="0.7"/></g>
    <path d="M-2 24 q14 20 -4 27" fill="none" ${ink(5)}/>${mouth}
    <path d="M-134 -6 C -160 -150 -40 -176 30 -164 C 110 -154 160 -100 134 -6 C 114 -60 88 -86 58 -98 C 30 -52 -60 -44 -112 -62 C -122 -46 -130 -28 -134 -6Z" fill="url(#hair)" ${ink(6)}/>
    <path d="M-92 -128 C -40 -162 40 -158 86 -128" fill="none" stroke="#8a5a46" stroke-width="12" stroke-linecap="round" opacity="0.75"/>
  </g>`;

  const armL = o.armL || [14, 8], armR = o.armR || [14, 8];
  return legs + body + head + arm(-1, armL[0], armL[1], o.sleeve) + arm(1, armR[0], armR[1], o.sleeve);
}

/* ---------- props ---------- */

const building = (w, h, colour, t) => {
  let s = `<rect x="0" y="${-h}" width="${w}" height="${h}" rx="10" fill="${colour}" ${ink(6)}/><rect x="${w - 46}" y="${-h}" width="46" height="${h}" fill="#000" opacity="0.18"/><rect x="-12" y="${-h - 24}" width="${w + 24}" height="34" rx="8" fill="${colour}" ${ink(6)}/>`;
  for (let r = 0; r * 100 + 50 < h - 90; r++)
    for (let c = 0; c * 86 + 30 < w - 70; c++) {
      const lit = (r * 7 + c * 5 + Math.floor(t / 1.7)) % 6 !== 0;
      s += `<rect x="${30 + c * 86}" y="${-h + 40 + r * 100}" width="50" height="60" rx="8" fill="${lit ? "#ffe9a6" : "#8fb4cc"}" ${ink(4)}/><path d="M${55 + c * 86} ${-h + 40 + r * 100} v60" ${ink(3)}/>`;
    }
  return s;
};

const glassOfWater = (w, h, level, t) => {
  const top = -h * level, edge = (y) => w * 0.5 * (0.76 + 0.24 * (-y / h));
  const a = wave(t, 4) * 7;
  return `<path d="M${-w / 2} ${-h} L${-w * 0.38} 0 Q0 26 ${w * 0.38} 0 L${w / 2} ${-h}Z" fill="url(#glass)" opacity="0.55"/>` +
    `<path d="M${-edge(top)} ${top} Q${-w / 6} ${top - 18 - a} 0 ${top} T${edge(top)} ${top} L${w * 0.38} -6 Q0 18 ${-w * 0.38} -6Z" fill="url(#water)" opacity="0.92"/>` +
    `<path d="M${-w / 2} ${-h} L${-w * 0.38} 0 Q0 26 ${w * 0.38} 0 L${w / 2} ${-h}" fill="none" ${ink(8)}/><ellipse cx="0" cy="${-h}" rx="${w / 2}" ry="${w * 0.07}" fill="none" ${ink(7)}/>` +
    `<path d="M${-w * 0.34} ${-h + 50} L${-w * 0.27} -50" stroke="#fff" stroke-width="18" stroke-linecap="round" opacity="0.6"/>`;
};

const question = (colour = "#ffe23d") =>
  `<text text-anchor="middle" y="90" font-family="Arial Black, Arial" font-weight="900" font-size="260" fill="${colour}" stroke="${INK}" stroke-width="14" paint-order="stroke">?</text>`;

const chip = (text, fill, colour = "#fff", size = 52) => {
  const w = text.length * size * 0.56 + 80;
  return `<g filter="url(#shadow)"><rect x="${-w / 2}" y="${-size}" width="${w}" height="${size * 1.9}" rx="${size * 0.95}" fill="${fill}" stroke="#fff" stroke-width="6"/></g>` +
    `<text text-anchor="middle" y="${size * 0.3}" font-family="Nirmala UI" font-weight="700" font-size="${size}" fill="${colour}">${text}</text>`;
};

/* ---------- scenes: t = seconds inside the scene, d = its length, m = mouth ---------- */

function sceneTap(t, d, m) {
  const fall = (t % 0.75) / 0.75;
  const level = 0.18 + 0.5 * smooth(prog(t, 0, d));
  const tiles = Array.from({ length: 9 }, (_, i) => `<path d="M${i * 150 - 60} -200 v1500" stroke="#fff" stroke-width="6" opacity="0.5"/><path d="M-200 ${i * 150} h1500" stroke="#fff" stroke-width="6" opacity="0.5"/>`).join("");
  const window_ = at(820, 330, 1, `<rect x="-150" y="-170" width="300" height="340" rx="18" fill="url(#sky)" ${ink(9)}/><circle cx="50" cy="-70" r="46" fill="#ffd94a"/><ellipse cx="${-40 + wave(t, 0.6) * 25}" cy="40" rx="80" ry="30" fill="#fff"/><path d="M0 -170 v340 M-150 0 h300" ${ink(8)}/>`);
  const tap = at(330, 430, 1, `<g filter="url(#shadow)"><path d="M-560 -40 H40 a100 100 0 0 1 100 100 V150 H60 V80 a20 20 0 0 0 -20 -20 H-560Z" fill="url(#steel)" ${ink(8)}/><rect x="-90" y="-130" width="46" height="90" fill="url(#steel)" ${ink(7)}/><rect x="-170" y="-166" width="200" height="46" rx="23" fill="#e8453c" ${ink(7)}/><rect x="48" y="150" width="104" height="36" rx="12" fill="url(#steel)" ${ink(7)}/></g>`);
  const water = fall < 0.8
    ? at(430, lerp(660, 1330 - 330 * level, Math.pow(fall / 0.8, 2)), 0.75, drop())
    : [-1, 0, 1].map((i) => { const k = (fall - 0.8) / 0.2; return `<circle cx="${430 + i * 70 * k}" cy="${1330 - 330 * level - 80 * Math.sin(Math.PI * k) * (1 - Math.abs(i) * 0.3)}" r="${13 * (1 - k * 0.6)}" fill="#35b5f0" ${ink(3)}/>`; }).join("");
  const counter = `<rect x="-200" y="1330" width="1500" height="800" fill="url(#wood)" ${ink(8)}/><rect x="-200" y="1330" width="1500" height="46" fill="#fff" opacity="0.25"/>`;
  const girl = at(835, 900 + (1 - out(prog(t, 0.3, 0.7))) * 700, 1.0,
    meera({ t, mouth: m, mood: t < 2 ? "wow" : "think", look: -1, legs: false, armL: [12, 8 - 153 * out(prog(t, 0.9, 0.6)) + wave(t, 3) * 3], armR: [14, 6] }));
  return bg("wall") + tiles + window_ + girl + tap + water + counter +
    floorShadow(430, 1335, 190) + at(430, 1330, 1, glassOfWater(280, 380, level, t)) +
    at(590, 330 + wave(t, 2.4) * 16, pop(t, 0.15), question(), wave(t, 1.8) * 8);
}

function sceneBorewell(t, d, m) {
  const camY = -260 * smooth(prog(t, 0.6, d * 0.55));
  const soil = [["#b88a63", 860, 250], ["#96694a", 1100, 240], ["#73503a", 1330, 240]]
    .map(([c, y, h], i) => `<path d="M-200 ${y} Q300 ${y - 34 + i * 12} 640 ${y} T1300 ${y} V${y + h + 60} H-200Z" fill="${c}" ${ink(6)}/>` +
      Array.from({ length: 12 }, (_, k) => `<ellipse cx="${(k * 197 + i * 90) % 1080}" cy="${y + 60 + ((k * 61) % (h - 80))}" rx="${14 + (k % 3) * 8}" ry="${10 + (k % 2) * 6}" fill="#000" opacity="0.16"/>`).join("")).join("");
  const aquifer = `<path d="M-200 1560 Q200 ${1520 + wave(t, 2) * 26} 540 1560 T1300 1560 V2400 H-200Z" fill="url(#water)" ${ink(7)}/>` + bubbles(t, 18, 40, 1040, 1580, 2100);
  const minerals = Array.from({ length: 16 }, (_, i) => {
    const k = ((t * 0.34 + i / 16) % 1);
    return `<path d="M0 -12 L11 0 L0 12 L-11 0Z" transform="translate(${540 + wave(t, 5, i * 2) * 12} ${lerp(1640, 660, k)}) rotate(${t * 90 + i * 40})" fill="#fff" ${ink(3)}/>`;
  }).join("");
  const pipe = `<rect x="502" y="640" width="76" height="1030" fill="url(#steel)" ${ink(7)}/><rect x="522" y="660" width="36" height="990" fill="#2ea7ea" opacity="0.55"/>`;
  const pump = `<rect x="456" y="590" width="168" height="76" rx="20" fill="#e8453c" ${ink(7)}/><circle cx="540" cy="628" r="20" fill="#fff" ${ink(4)}/><path d="M540 628 l${Math.cos(t * 7) * 17} ${Math.sin(t * 7) * 17}" ${ink(5)}/>`;
  const world = bg("sky") + at(880, 280, 1, `<circle r="${92 + wave(t, 2) * 6}" fill="#ffe36a"/><circle r="150" fill="url(#glow)"/>`) +
    at(70, 800, 1, building(300, 520, "#e8765a", t)) + at(720, 800, 1, building(290, 420, "#5a8fd6", t)) +
    `<rect x="-200" y="795" width="1500" height="70" fill="#7cc45a" ${ink(6)}/>` + soil + aquifer + pipe + minerals + pump;
  const needle = -80 + 145 * back(prog(t, 2.2, 1.2)) + (t > 3.4 ? wave(t, 11) * 3 : 0);
  const gauge = at(255, 700, pop(t, 2), `<g filter="url(#shadow)"><circle r="175" fill="#fff" ${ink(9)}/></g>
    <path d="M-130 0 A130 130 0 0 1 -65 -113" fill="none" stroke="#4cc36b" stroke-width="34"/><path d="M-65 -113 A130 130 0 0 1 65 -113" fill="none" stroke="#ffc83d" stroke-width="34"/><path d="M65 -113 A130 130 0 0 1 130 0" fill="none" stroke="#e8453c" stroke-width="34"/>
    <g transform="rotate(${needle})"><path d="M-11 0 L0 -126 L11 0Z" fill="${INK}"/></g><circle r="22" fill="${INK}"/>
    <text y="92" text-anchor="middle" font-family="Arial" font-weight="700" font-size="66" fill="${INK}">TDS</text>`);
  return at(0, camY, 1, world) + gauge + at(830, 640, pop(t, 0.6), chip("2018 की बात", "#1d4f91"));
}

function scenePipeline(t, d, m) {
  const path = "M150 440 C 420 420 230 700 520 760 S 940 800 760 1040";
  const draw = smooth(prog(t, 0.5, 2.2));
  const grid = Array.from({ length: 14 }, (_, i) => `<path d="M-200 ${i * 150} L1300 ${i * 150 - 260} M${i * 160 - 400} -200 l300 2300" stroke="#fff" stroke-width="4" opacity="0.1"/>`).join("");
  const river = `<path d="M-200 250 C 200 140 260 420 120 560 S -60 900 -200 940" fill="none" stroke="#7fe0ff" stroke-width="90" opacity="0.5"/>`;
  const line = `<mask id="reveal"><path d="${path}" pathLength="1" fill="none" stroke="#fff" stroke-width="90" stroke-dasharray="1" stroke-dashoffset="${1 - draw}"/></mask>` +
    `<g mask="url(#reveal)"><path d="${path}" fill="none" stroke="${INK}" stroke-width="66" stroke-linecap="round"/><path d="${path}" fill="none" stroke="#fff" stroke-width="52" stroke-linecap="round"/><path d="${path}" fill="none" stroke="#22b4f2" stroke-width="28" stroke-dasharray="52 40" stroke-dashoffset="${-t * 120}"/></g>`;
  const pin = (label, colour) => `<path d="M0 0 C -20 -40 -74 -70 -74 -130 A74 74 0 1 1 74 -130 C 74 -70 20 -40 0 0Z" fill="${colour}" ${ink(8)}/><circle cy="-130" r="40" fill="#fff"/>${at(0, -128, 0.55, drop())}${at(0, -270, 1, chip(label, "#063b36", "#fff", 46))}`;
  const homes = [[640, 1150, 200, 250, "#f08a5d"], [830, 1170, 180, 330, "#f7c548"]]
    .map(([x, y, w, h, c], i) => at(x, y, pop(t, 2.3 + i * 0.18), building(w, h, c, t))).join("");
  const calendar = at(300, 1080 + wave(t, 2) * 8, pop(t, 0.2), `<g filter="url(#shadow)"><rect x="-160" y="-150" width="320" height="300" rx="28" fill="#fff" ${ink(8)}/></g><path d="M-160 -122 a28 28 0 0 1 28 -28 h264 a28 28 0 0 1 28 28 v62 h-320Z" fill="#e8453c" ${ink(8)}/>
    <text y="-83" text-anchor="middle" font-family="Nirmala UI" font-weight="700" font-size="54" fill="#fff">अगस्त</text><text y="70" text-anchor="middle" font-family="Arial" font-weight="900" font-size="112" fill="${INK}">2026</text><text y="128" text-anchor="middle" font-family="Nirmala UI" font-weight="700" font-size="42" fill="#0d6b63">घोषणा</text>`, wave(t, 1.3) * 3);
  return bg("teal") + grid + river + line + homes + at(150, 440, pop(t, 0.3), pin("जासपुर", "#1d9bf0")) +
    (t > 2.5 ? at(760, 790, pop(t, 2.5), pin("बोपल • घुमा", "#ffb020")) : "") + calendar;
}

function sceneChoice(t, d, m) {
  const card = (label, inner, hot) => `<g filter="url(#shadow)"><rect x="-150" y="-210" width="300" height="420" rx="36" fill="#fff" stroke="${hot ? "#ffe23d" : "#fff"}" stroke-width="16"/></g>${inner}<text y="170" text-anchor="middle" font-family="Nirmala UI" font-weight="700" font-size="54" fill="${INK}">${label}</text>`;
  const bore = `<rect x="-115" y="-60" width="230" height="140" rx="12" fill="#96694a" ${ink(5)}/><rect x="-22" y="-140" width="44" height="200" fill="url(#steel)" ${ink(5)}/><rect x="-55" y="-165" width="110" height="40" rx="10" fill="#e8453c" ${ink(5)}/><path d="M-115 40 q57 -22 115 0 t115 0 v40 h-230Z" fill="url(#water)" ${ink(4)}/>`;
  const canal = `<circle cx="60" cy="-130" r="34" fill="#ffd94a" ${ink(4)}/>` + [0, 1, 2].map((i) => `<path d="M-115 ${-50 + i * 55} q29 ${-28 + wave(t, 3, i) * 8} 58 0 t58 0 t58 0 t56 0" fill="none" stroke="#1d9bf0" stroke-width="26" stroke-linecap="round"/>`).join("");
  const both = at(-48, -40, 1.05, drop("#8fd6ff")) + at(48, 0, 1.05, drop()) + `<text y="-105" text-anchor="middle" font-family="Arial" font-weight="900" font-size="90" fill="${INK}">+</text>`;
  const active = Math.floor(clamp((t - 1.2) / 0.9, 0, 2.99));
  const cards = [["बोरवेल", bore], ["नर्मदा", canal], ["दोनों", both]].map(([label, art], i) =>
    at(190 + i * 350, 500 + wave(t, 2, i * 2) * 10, pop(t, 0.25 + i * 0.28) * (t > 1.2 && active === i ? 1.08 : 1) * 0.98, card(label, art, t > 1.2 && active === i), (i - 1) * 3)).join("");
  const rays = Array.from({ length: 14 }, (_, i) => `<path d="M0 0 L-90 -1500 L90 -1500Z" transform="translate(540 1050) rotate(${i * 25.7 + t * 6})" fill="#fff" opacity="0.06"/>`).join("");
  const look = t > 1.2 ? active - 1 : 0;
  return bg("plum") + rays + cards + floorShadow(540, 1665, 240) +
    at(540, 965, 0.93, meera({ t, mouth: m, mood: "think", look, armL: [42 + wave(t, 2) * 4, 112], armR: [42 - wave(t, 2) * 4, 112] })) +
    at(875, 900, pop(t, 1), question(), 10 + wave(t, 3) * 6) + at(195, 940, pop(t, 1.25), at(0, 0, 0.7, question("#8ef0ff")), -14);
}

function sceneTest(t, d, m) {
  const dip = out(prog(t, 0.4, 0.8));
  const ripple = t > 0.9 ? [0, 0.33, 0.66].map((o) => { const k = ((t - 0.9) * 0.8 + o) % 1; return `<ellipse cx="420" cy="1003" rx="${50 + 190 * k}" ry="${9 + 26 * k}" fill="none" stroke="#fff" stroke-width="7" opacity="${1 - k}"/>`; }).join("") : "";
  const bars = [0, 1, 2, 3, 4].map((i) => { const h = 20 + 55 * Math.abs(Math.sin(t * 4 + i)); return `<rect x="${-72 + i * 32}" y="${-190 - h}" width="22" height="${h}" rx="5" fill="#1d6b2c"/>`; }).join("");
  const meter = at(420, lerp(150, 660, dip) + wave(t, 2.2) * 6, 1, `<g filter="url(#shadow)"><rect x="-130" y="-320" width="260" height="490" rx="56" fill="#2f3b46" ${ink(9)}/></g>
    <rect x="-95" y="-280" width="190" height="190" rx="22" fill="#cdeeb0" ${ink(6)}/>${bars}<text y="-112" text-anchor="middle" font-family="Arial" font-weight="900" font-size="58" fill="#1d6b2c">TDS</text>
    <circle cy="-10" r="42" fill="#e8453c" ${ink(6)}/><rect x="-52" y="80" width="104" height="24" rx="12" fill="#8fa3b3"/><rect x="-52" y="170" width="28" height="190" rx="12" fill="url(#steel)" ${ink(6)}/><rect x="24" y="170" width="28" height="190" rx="12" fill="url(#steel)" ${ink(6)}/>`, 7);
  const germ = (c) => `${Array.from({ length: 10 }, (_, i) => `<path d="M0 -38 v-20" transform="rotate(${i * 36})" stroke="${c}" stroke-width="10" stroke-linecap="round"/>`).join("")}<circle r="40" fill="${c}" ${ink(5)}/><circle cx="-13" cy="-7" r="8" fill="#fff"/><circle cx="13" cy="-7" r="8" fill="#fff"/><circle cx="-13" cy="-6" r="4" fill="${INK}"/><circle cx="13" cy="-6" r="4" fill="${INK}"/><path d="M-13 16 q13 9 26 0" fill="none" ${ink(4)}/>`;
  const lens = at(815, 560 + wave(t, 1.7) * 14, pop(t, d * 0.52), `<g filter="url(#shadow)"><path d="M100 110 L210 250" stroke="${INK}" stroke-width="74" stroke-linecap="round"/><path d="M100 110 L210 250" stroke="#c98a55" stroke-width="54" stroke-linecap="round"/><circle r="180" fill="#eaf9ff" ${ink(22)}/></g>
    ${at(-60 + wave(t, 2) * 14, -40, 1.1, germ("#8ccf4a"), t * 25)}${at(68, 30 + wave(t, 2.5) * 16, 0.85, germ("#c470d8"), -t * 30)}${at(-30, 90 + wave(t, 3) * 10, 0.55, germ("#ff9b54"), t * 40)}
    <path d="M-135 -60 A150 150 0 0 1 -60 -135" fill="none" stroke="#fff" stroke-width="18" stroke-linecap="round"/>`);
  return bg("night") + bubbles(t, 22, 0, 1080, 200, 1700) + `<rect x="-200" y="1330" width="1500" height="800" fill="url(#wood)" ${ink(8)}/>` +
    floorShadow(420, 1340, 300) + at(420, 1330, 1, glassOfWater(480, 520, 0.63, t)) + meter + ripple + lens +
    at(815, 860, pop(t, d * 0.6), chip("लैब जाँच अलग", "#7a3fc0", "#fff", 46));
}

function sceneComment(t, d, m, beat) {
  const rays = Array.from({ length: 16 }, (_, i) => `<path d="M0 0 L-80 -1600 L80 -1600Z" transform="translate(540 1000) rotate(${i * 22.5 + t * 9})" fill="#fff" opacity="0.1"/>`).join("");
  const bubble = (w, fill, inner) => `<g filter="url(#shadow)"><path d="M${-w / 2} -80 h${w} a40 40 0 0 1 40 40 v80 a40 40 0 0 1 -40 40 h${-w + 90} l-80 66 14 -66 h-24 a40 40 0 0 1 -40 -40 v-80 a40 40 0 0 1 40 -40Z" fill="${fill}" ${ink(8)}/></g>${inner}`;
  const words = (text) => `<text y="18" text-anchor="middle" font-family="Nirmala UI" font-weight="700" font-size="52" fill="${INK}">${text}</text>`;
  const dots = [-70, 0, 70].map((x, i) => `<circle cx="${x}" cy="${-4 + Math.sin(t * 7 - i) * 14}" r="22" fill="#ff8a1f" ${ink(4)}/>`).join("");
  const confetti = Array.from({ length: 24 }, (_, i) => { const k = (t * (0.16 + (i % 5) * 0.03) + i * 0.19) % 1; return at((i * 181) % 1080 + wave(t, 2, i) * 30, -80 + k * 1900, 0.3 + (i % 3) * 0.12, drop(i % 3 ? "url(#water)" : "#fff"), wave(t, 3, i) * 20, t > 0.4 ? 0.9 : 0); }).join("");
  return bg("sun") + rays + confetti + at(330, 500 + wave(t, 2) * 12, pop(t, 0.2), bubble(420, "#fff", words(beat.bubble || "आपकी सोसाइटी?"))) +
    at(780, 660 + wave(t, 2, 2) * 12, pop(t, 0.55), bubble(230, "#fff", dots)) + floorShadow(540, 1680, 250) +
    at(540, 935, 1.02, meera({ t, mouth: m, mood: "happy", look: 0, armL: [16, 8], armR: [112, 176 + wave(t, 9) * 22] })) + contactCard(t);
}

function contactCard(t) {
  const c = window.CONTACT;
  if (!c || !c.phone) return "";
  return at(540, 315, pop(t, 0.3), `<g filter="url(#shadow)"><rect x="-390" y="-82" width="780" height="174" rx="44" fill="#fff" stroke="#0b5e93" stroke-width="10"/></g>
    <text y="-8" text-anchor="middle" font-family="Nirmala UI" font-weight="700" font-size="56" fill="#0b5e93">WhatsApp: ${c.phone}</text>
    <text y="58" text-anchor="middle" font-family="Nirmala UI" font-weight="700" font-size="40" fill="#33201a">Instagram: ${c.instagram}</text>`);
}

/* name: [scene, zoom from, zoom to, focus x, focus y] */
const STAGE = {
  tap: [sceneTap, 1.22, 1.0, 520, 780],
  borewell: [sceneBorewell, 1.0, 1.07, 540, 900],
  pipeline: [scenePipeline, 1.1, 1.0, 540, 800],
  choice: [sceneChoice, 1.0, 1.06, 540, 850],
  test: [sceneTest, 1.08, 1.0, 480, 850],
  comment: [sceneComment, 1.0, 1.06, 540, 1000],
};

/* ---------- captions and frame ---------- */

function captions(lines, t, d) {
  const all = lines.join(" ").split(" ");
  const total = all.reduce((n, w) => n + w.length + 1, 0);
  const spoken = clamp(t / (d * 0.86)) * total;
  let seen = 0;
  const size = 70, gap = 100, boxH = lines.length * gap + 50;
  const width = Math.min(1000, Math.max(...lines.map((l) => l.length)) * size * 0.54 + 110);
  const text = lines.map((line, i) => {
    const spans = line.split(" ").map((word) => {
      const on = spoken >= seen;
      const current = on && spoken < seen + word.length + 1;
      seen += word.length + 1;
      return `<tspan fill="${current ? "#ffe23d" : "#ffffff"}" opacity="${on ? 1 : 0.55}">${word} </tspan>`;
    }).join("");
    return `<text x="540" y="${i * gap + 92}" text-anchor="middle" xml:space="preserve" font-family="Nirmala UI" font-weight="700" font-size="${size}">${spans}</text>`;
  }).join("");
  const k = out(prog(t, 0.1, 0.35));
  return `<g transform="translate(0 ${1500 - boxH / 2 + 60 * (1 - k)})" opacity="${k}"><rect x="${540 - width / 2}" y="0" width="${width}" height="${boxH}" rx="40" fill="#10202e" opacity="0.84"/><rect x="${540 - 60}" y="-8" width="120" height="14" rx="7" fill="#22c1f1"/>${text}</g>`;
}

/** timeline: [{scene, bubble?, start, length, caption: [line, ...], mouth: [0..1 per frame]}] */
window.drawFrame = function (time, timeline, brand) {
  let i = timeline.findIndex((s) => time < s.start + s.length);
  if (i < 0) i = timeline.length - 1;

  const shot = (k) => {
    const s = timeline[k], t = time - s.start;
    const m = s.mouth[Math.max(0, Math.round(t * 30))] || 0;
    const [scene, from, to, cx, cy] = STAGE[s.scene];
    const z = lerp(from, to, smooth(prog(t, 0, s.length)));
    return `<g transform="translate(${cx} ${cy}) scale(${z}) translate(${-cx} ${-cy})">${scene(t, s.length, m, s)}</g>`;
  };

  // Water-drop iris: the next scene grows out of a circle over the previous one.
  const since = time - timeline[i].start, TRANSITION = 0.5;
  let body = shot(i);
  if (i > 0 && since < TRANSITION) {
    const r = smooth(since / TRANSITION) * 2300;
    body = shot(i - 1) + `<clipPath id="iris"><circle cx="540" cy="900" r="${r}"/></clipPath><g clip-path="url(#iris)">${body}</g>` +
      `<circle cx="540" cy="900" r="${r}" fill="none" stroke="#8fe6ff" stroke-width="44"/><circle cx="540" cy="900" r="${r + 34}" fill="none" stroke="#fff" stroke-width="12"/>`;
  }

  const header = brand ? at(540, 150, 1, chip(brand, "#0b5e93", "#fff", 46)) : "";
  const s = timeline[i];
  document.body.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block">${DEFS}${body}${captions(s.caption, time - s.start, s.length)}${header}</svg>`;
};
