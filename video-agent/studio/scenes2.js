/* Scenes for more stories. Loaded after scene.js and added to its STAGE registry. */
"use strict";

const label = (text, x, y, t, start, fill = "#0b5e93", size = 48) => at(x, y, pop(t, start), chip(text, fill, "#fff", size));
const counterTop = `<rect x="-200" y="1330" width="1500" height="800" fill="url(#wood)" ${ink(8)}/><rect x="-200" y="1330" width="1500" height="46" fill="#fff" opacity="0.25"/>`;
const tileWall = () => bg("wall") + Array.from({ length: 9 }, (_, i) => `<path d="M${i * 150 - 60} -200 v1500 M-200 ${i * 150} h1500" stroke="#fff" stroke-width="6" opacity="0.5"/>`).join("");

/* ---------- what is RO ---------- */

function scenePurifier(t, d, m) {
  const level = 0.3 + 0.45 * smooth(prog(t, 0, d));
  const unit = at(330, 560 + (1 - out(prog(t, 0, 0.6))) * -500, 1, `<g filter="url(#shadow)"><rect x="-210" y="-300" width="420" height="640" rx="56" fill="#f7fbff" ${ink(9)}/></g>
    <rect x="-210" y="-300" width="420" height="150" rx="56" fill="#0b5e93" ${ink(9)}/><text y="-205" text-anchor="middle" font-family="Arial" font-weight="900" font-size="80" fill="#fff">RO</text>
    <rect x="-150" y="-100" width="300" height="290" rx="30" fill="#dff3ff" ${ink(6)}/>
    <rect x="-144" y="${184 - 278 * level}" width="288" height="${278 * level}" rx="18" fill="url(#water)"/>${bubbles(t, 8, -130, 130, 184 - 278 * level, 170)}
    <circle cx="-120" cy="250" r="20" fill="#4cc36b" ${ink(5)} opacity="${0.55 + 0.45 * Math.abs(wave(t, 3))}"/><circle cx="-60" cy="250" r="20" fill="#ffc83d" ${ink(5)}/>
    <rect x="40" y="240" width="110" height="34" rx="17" fill="url(#steel)" ${ink(5)}/><rect x="104" y="270" width="26" height="56" fill="url(#steel)" ${ink(5)}/>`);
  const k = (t % 0.6) / 0.6;
  const drip = at(447, 900 + 300 * k * k, 0.5, drop(), 0, k < 0.9 ? 1 : 0);
  return tileWall() + at(790, 940, 0.98, meera({ t, mouth: m, mood: "think", look: -1, legs: false, armL: [12, -145], armR: [14, 6] })) +
    counterTop + unit + drip + at(440, 1330, 1, glassOfWater(170, 190, 0.2 + 0.5 * prog(t, 0, d), t)) +
    at(790, 420 + wave(t, 2.4) * 16, pop(t, 0.5), question(), 8);
}

function sceneMembrane(t, d, m) {
  const piston = 40 * Math.abs(wave(t, 3));
  const salts = Array.from({ length: 16 }, (_, i) => {
    const k = (t * (0.35 + (i % 4) * 0.05) + i * 0.13) % 1;
    const x = k < 0.7 ? lerp(170, 500, k / 0.7) : lerp(500, 250, (k - 0.7) / 0.3);
    return at(x, 520 + ((i * 97) % 560) + wave(t, 4, i) * 14, 1, `<path d="M0 -20 L18 0 L0 20 L-18 0Z" fill="#fff" ${ink(4)}/>`, t * 80 + i * 30);
  }).join("");
  const through = Array.from({ length: 10 }, (_, i) => {
    const k = (t * 0.45 + i * 0.1) % 1;
    return at(lerp(400, 930, k), 540 + ((i * 131) % 520), 0.42, drop(), -90, t > 1 ? Math.min(1, 4 * (1 - k)) : 0);
  }).join("");
  const chamber = `<g filter="url(#shadow)"><rect x="90" y="440" width="900" height="720" rx="60" fill="#eaf8ff" ${ink(10)}/></g>
    <path d="M100 480 q20 -30 60 -30 h370 v700 h-370 q-60 0 -60 -60Z" fill="#8fd2f5" opacity="0.65"/>`;
  const membrane = `<rect x="520" y="430" width="44" height="740" rx="20" fill="#ffb020" ${ink(8)}/>` +
    Array.from({ length: 17 }, (_, i) => `<circle cx="542" cy="${470 + i * 42}" r="7" fill="#fff"/>`).join("");
  const arrow = at(120 + piston, 800, 1, `<path d="M-90 -40 H40 V-90 L150 0 L40 90 V40 H-90Z" fill="#e8453c" ${ink(8)}/>`);
  return bg("night") + bubbles(t, 20, 0, 1080, 200, 1700) + chamber + salts + through + membrane + arrow +
    label("Reverse Osmosis", 540, 340, t, 0.2, "#7a3fc0", 62) + label("दबाव", 210, 1220, t, 0.7, "#e8453c") +
    label("झिल्ली", 542, 1260, t, 1.1, "#c9820a") + label("साफ़ पानी", 850, 1220, t, 1.5, "#1d8a4a");
}

/* ---------- girl story: salty tea ---------- */

function sceneTea(t, d, m) {
  const sip = prog(t, 0.7, 0.5) - prog(t, 1.7, 0.4);
  const lift = smooth(clamp(sip));
  const cupX = lerp(62, 20, lift), cupY = lerp(236, 120, lift);
  const steam = [0, 1, 2].map((i) => `<path d="M${-22 + i * 22} -48 q${wave(t, 4, i) * 22} -34 0 -62 t0 -54" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity="0.8"/>`).join("");
  const cup = at(cupX, cupY, 1, `<path d="M-46 -38 h92 l-10 78 q-36 16 -72 0Z" fill="#fff" ${ink(6)}/><path d="M46 -22 q40 4 -6 42" fill="none" ${ink(9)}/><ellipse cy="-38" rx="46" ry="11" fill="#b9713a" ${ink(5)}/>${steam}`);
  const face = meera({ t, mouth: m, mood: t < 1.8 ? "happy" : "worry", look: 0, legs: false, armL: [14, 6], armR: [lerp(22, 34, lift), lerp(-112, -148, lift)] });
  const window_ = at(230, 420, 1, `<rect x="-150" y="-170" width="300" height="340" rx="18" fill="url(#sky)" ${ink(9)}/><circle cx="-50" cy="-70" r="46" fill="#ffd94a"/><path d="M0 -170 v340 M-150 0 h300" ${ink(8)}/>`);
  return tileWall() + window_ + at(520, 900, 1.3, face + cup) + counterTop +
    label("PG की पहली सुबह", 700, 360, t, 0.2, "#1d4f91") + at(880, 650 + wave(t, 2) * 14, pop(t, 2), question(), 12) +
    label("नमकीन?", 190, 750, t, 2.3, "#e8453c", 58);
}

function sceneMinerals(t, d, m) {
  const specks = Array.from({ length: 22 }, (_, i) => {
    const a = i * 2.4 + t * (0.3 + (i % 3) * 0.1), r = 25 + ((i * 47) % 170);
    return at(Math.cos(a) * r, Math.sin(a) * r, 0.6 + (i % 3) * 0.2, `<path d="M0 -22 L20 0 L0 22 L-20 0Z" fill="${["#fff", "#ffd24a", "#c9a0ff"][i % 3]}" ${ink(5)}/>`, t * 60 + i * 20);
  }).join("");
  const lens = at(650 + wave(t, 1.3) * 26, 640 + wave(t, 1.9) * 18, pop(t, 0.6), `<g filter="url(#shadow)"><path d="M140 160 L290 340" stroke="${INK}" stroke-width="90" stroke-linecap="round"/><path d="M140 160 L290 340" stroke="#c98a55" stroke-width="66" stroke-linecap="round"/><circle r="240" fill="#7fd3f7" ${ink(26)}/></g>${specks}
    <path d="M-185 -75 A200 200 0 0 1 -75 -185" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round"/>`);
  return bg("teal") + bubbles(t, 18, 0, 1080, 300, 1700) + counterTop + floorShadow(370, 1340, 260) +
    at(370, 1330, 1, glassOfWater(420, 560, 0.7, t)) + lens + label("दिखता साफ़ है…", 320, 340, t, 0.2, "#063b36") +
    label("घुले नमक और खनिज", 650, 1020, t, 1.4, "#7a3fc0");
}

/* ---------- history: Rani ki Vav ---------- */

function stepwell(t) {
  let s = bg("sky") + at(860, 280, 1, `<circle r="90" fill="#ffe36a"/><circle r="160" fill="url(#glow)"/>`);
  const stone = ["#e8b878", "#d9a262", "#c78e50", "#b47c42", "#9f6b37"];
  stone.forEach((c, i) => {
    const x = -60 + i * 105, w = 1200 - i * 210, y = 640 + i * 175;
    s += `<rect x="${x}" y="${y}" width="${w}" height="${1900 - y}" fill="${c}" ${ink(6)}/><rect x="${x - 14}" y="${y - 30}" width="${w + 28}" height="44" rx="8" fill="#f2cc92" ${ink(6)}/>`;
    const n = 9 - i * 1;
    for (let k = 0; k < n; k++) {
      const px = x + 30 + (k * (w - 90)) / (n - 1);
      s += `<path d="M${px} ${y + 130} v-70 a15 15 0 0 1 30 0 v70Z" fill="#6d4524" ${ink(4)}/><rect x="${px - 10}" y="${y + 18}" width="50" height="14" fill="#f2cc92" ${ink(3)}/>`;
    }
  });
  return s + `<path d="M360 1530 Q450 ${1505 + wave(t, 2) * 16} 540 1530 T720 1530 V1900 H360Z" fill="url(#water)" ${ink(7)}/>` + bubbles(t, 8, 380, 700, 1550, 1850);
}

function sceneStepwell(t, d, m) {
  const tilt = 220 * (1 - smooth(prog(t, 0, d * 0.7)));
  const note = at(540, 800 + wave(t, 2) * 10, pop(t, 0.2) * (1 - smooth(prog(t, d * 0.55, 0.5))), `<g filter="url(#shadow)"><rect x="-300" y="-150" width="600" height="300" rx="26" fill="#c9b6ea" ${ink(8)}/></g>
    <rect x="-270" y="-120" width="540" height="240" rx="16" fill="none" stroke="#6b4fa0" stroke-width="6"/><text x="-150" y="35" text-anchor="middle" font-family="Arial" font-weight="900" font-size="112" fill="#3d2a66">₹100</text>
    <path d="M20 70 h220 v-30 h-30 v-30 h-30 v-30 h-30 v-30 h-40 v30 h-30 v30 h-30 v30 h-30Z" fill="#8f76c4" ${ink(5)}/>`, -5 + wave(t, 1.4) * 3);
  return at(0, tilt, 1, stepwell(t)) + note + label("सौ रुपये के नोट पर!", 540, 420, t, 0.6, "#7a3fc0", 56);
}

function sceneQueen(t, d, m) {
  const crown = `<g transform="translate(0 ${-176 + wave(t, 2.1) * 2})"><path d="M-92 0 L-104 -92 L-52 -48 L0 -120 L52 -48 L104 -92 L92 0Z" fill="#ffcc33" ${ink(7)}/><circle cy="-34" r="16" fill="#e8453c" ${ink(4)}/><circle cx="-52" cy="-22" r="10" fill="#1d9bf0" ${ink(3)}/><circle cx="52" cy="-22" r="10" fill="#1d9bf0" ${ink(3)}/></g>`;
  const rays = Array.from({ length: 14 }, (_, i) => `<path d="M0 0 L-80 -1400 L80 -1400Z" transform="translate(540 900) rotate(${i * 25.7 + t * 5})" fill="#ffe9a6" opacity="0.16"/>`).join("");
  const queen = meera({ t, mouth: m, mood: "happy", kurta: "#c2274b", sleeve: "#a81d3f", skirt: "#8f1838", glasses: false, armL: [16, 8], armR: [40, 120 + wave(t, 2) * 8] });
  return stepwell(t) + `<rect x="-200" y="-200" width="1480" height="2320" fill="#3a1d5c" opacity="0.45"/>` + rays +
    at(540, 960 + (1 - out(prog(t, 0, 0.7))) * 300, 0.98, queen + crown) +
    label("रानी की वाव, पाटण", 540, 370, t, 0.3, "#8a1c39", 56) + label("रानी उदयमती • 11वीं सदी", 540, 490, t, 0.9, "#1d4f91", 44) +
    label("कलाकार की कल्पना", 830, 1330, t, 1.2, "#555555", 32);
}

function scenePots(t, d, m) {
  const step = (i) => ({ x: -80 + i * 145, y: 1500 - i * 105 });
  const stairs = Array.from({ length: 9 }, (_, i) => `<rect x="${step(i).x}" y="${step(i).y}" width="1300" height="${2100 - step(i).y}" fill="${i % 2 ? "#c78e50" : "#d9a262"}" ${ink(6)}/><rect x="${step(i).x}" y="${step(i).y}" width="1300" height="24" fill="#f2cc92" ${ink(4)}/>`).join("");
  const pot = `<path d="M-48 -44 C -112 -26 -100 74 0 78 C 100 74 112 -26 48 -44 L40 -72 H-40Z" fill="#e0a030" ${ink(7)}/><ellipse cy="-74" rx="50" ry="14" fill="#f4c65a" ${ink(6)}/><path d="M-60 0 q10 34 36 46" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity="0.6"/>`;
  const woman = (start, colour, sleeve, offset) => {
    const k = start + smooth(prog(t, 0, d)) * 1.3;
    const bob = Math.abs(Math.sin(t * 5 + offset)) * 14;
    const who = meera({ t: t + offset, mouth: 0, mood: "happy", kurta: colour, sleeve, skirt: sleeve, glasses: false, armL: [150, 210], armR: [14, 8] });
    return at(step(k).x + 150, step(k).y - 370 - bob, 0.5, who + at(0, -235, 1, pot));
  };
  return bg("sun") + at(190, 520, 1, `<circle r="110" fill="#ffe36a"/><circle r="200" fill="url(#glow)"/>`) + stairs +
    `<path d="M-200 1640 Q200 ${1600 + wave(t, 2) * 20} 540 1640 T1300 1640 V2200 H-200Z" fill="url(#water)" ${ink(7)}/>` + bubbles(t, 14, 0, 1080, 1660, 1900) +
    woman(4.4, "#d93a6a", "#b92a56", 2) + woman(2.6, "#1f9e8a", "#178170", 1) + woman(0.8, "#8a4fd0", "#733cb4", 0) +
    label("सूखे में भी पानी", 700, 360, t, 0.3, "#7a3a10", 56);
}

Object.assign(STAGE, {
  purifier: [scenePurifier, 1.12, 1.0, 450, 800],
  membrane: [sceneMembrane, 1.0, 1.07, 540, 800],
  tea: [sceneTea, 1.15, 1.0, 540, 900],
  minerals: [sceneMinerals, 1.0, 1.08, 600, 700],
  stepwell: [sceneStepwell, 1.1, 1.0, 540, 1000],
  queen: [sceneQueen, 1.0, 1.08, 540, 850],
  pots: [scenePots, 1.08, 1.0, 540, 1100],
});
