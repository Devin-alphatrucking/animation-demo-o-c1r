/* Water shortage, normal vs alkaline RO, service and reject-water reels. */
"use strict";

const NORMAL = { body: "#c9d2da", trim: "#0b5e93" };
const ALKALINE = { body: "#2f3b46", trim: "#4cc36b" };
const panel = (w, h, fill = "#fff", stroke = "#22c1f1") =>
  `<g filter="url(#shadow)"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="40" fill="${fill}" stroke="${stroke}" stroke-width="9"/></g>`;

function sceneDryDam(t, d, m) {
  const level = 1 - smooth(prog(t, 0.5, d * 0.8));
  const waterTop = lerp(1420, 860, level);
  const cracks = Array.from({ length: 14 }, (_, i) => {
    const x = (i * 173) % 1080, y = 1470 + ((i * 89) % 380);
    return `<path d="M${x} ${y} l40 30 -15 45 55 35 M${x + 25} ${y + 75} l-60 20" fill="none" stroke="#7a4a22" stroke-width="7" stroke-linecap="round" opacity="${prog(t, 0.6 + i * 0.1, 0.5)}"/>`;
  }).join("");
  const wall = `<path d="M600 700 H1180 V1500 H690Z" fill="#b9c0c6" ${ink(9)}/>` +
    Array.from({ length: 4 }, (_, i) => `<rect x="${720 + i * 100}" y="760" width="60" height="130" rx="10" fill="#6b7580" ${ink(5)}/>`).join("") +
    Array.from({ length: 8 }, (_, i) => `<path d="M${650 + i * 8} ${960 + i * 60} h500" stroke="#000" stroke-opacity="0.12" stroke-width="6"/>`).join("");
  return bg("sun") + at(230, 420, 1, `<circle r="${120 + wave(t, 2) * 8}" fill="#ffe36a"/><circle r="240" fill="url(#glow)"/>`) +
    `<path d="M-200 1420 H1300 V2300 H-200Z" fill="#c98a4b" ${ink(8)}/>` +
    `<path d="M-200 ${waterTop} Q200 ${waterTop - 20 - wave(t, 3) * 12} 540 ${waterTop} T1300 ${waterTop} V1420 H-200Z" fill="url(#water)" ${ink(6)}/>` +
    wall + cracks + label("गुजरात 2026", 540, 320, t, 0.2, "#8a2c12", 62) + label("बारिश कम रही", 540, 450, t, 0.8, "#b4531a", 52) +
    at(330, 700 + wave(t, 2) * 8, pop(t, 1.6), panel(500, 250) + words("147 / 206 बाँध", 0, -20, 66, "#8a2c12") + words("70% से कम भरे (नवंबर)", 0, 65, 38, INK));
}

function sceneDistricts(t, d, m) {
  const names = ["कच्छ", "जामनगर", "पोरबंदर", "देवभूमि द्वारका"];
  const cards = names.map((n, i) => at(540, 620 + i * 190 + wave(t, 2, i) * 6, pop(t, 0.3 + i * 0.4),
    panel(720, 150, "#fff", "#e8772e") + `<g transform="translate(-290 0)">${drop("#c98a4b")}</g>` + words(n, 30, 20, 60, INK))).join("");
  return bg("sun") + cards + label("सूखा-प्रभावित घोषित", 540, 380, t, 0.1, "#8a2c12", 56);
}

function sceneSources(t, d, m) {
  const tank = at(540, 1130, pop(t, 0.2), `<g filter="url(#shadow)"><rect x="-190" y="-150" width="380" height="330" rx="60" fill="#2f3b46" ${ink(9)}/></g><rect x="-60" y="-190" width="120" height="50" rx="14" fill="#2f3b46" ${ink(7)}/>` + words("घर की टंकी", 0, 30, 50));
  const sources = [["बोरवेल", 200, 520], ["टैंकर", 540, 430], ["नहर", 880, 520]].map(([name, x, y], i) => {
    const pipe = `M${x} ${y + 110} Q${x} 880 ${540 + (i - 1) * 110} 980`;
    const icon = i === 0 ? `<rect x="-20" y="-70" width="40" height="120" fill="url(#steel)" ${ink(5)}/><rect x="-55" y="-90" width="110" height="36" rx="10" fill="#e8453c" ${ink(5)}/>`
      : i === 1 ? `<rect x="-85" y="-55" width="120" height="70" rx="30" fill="#1d9bf0" ${ink(5)}/><rect x="40" y="-35" width="50" height="55" rx="10" fill="#ffc83d" ${ink(5)}/><circle cx="-50" cy="30" r="20" fill="${INK}"/><circle cx="55" cy="30" r="20" fill="${INK}"/>`
      : [0, 1].map((k) => `<path d="M-80 ${-50 + k * 50} q20 ${-22 + wave(t, 3, k) * 6} 40 0 t40 0 t40 0 t40 0" fill="none" stroke="#1d9bf0" stroke-width="20" stroke-linecap="round"/>`).join("");
    return `<path d="${pipe}" fill="none" stroke="${INK}" stroke-width="40"/><path d="${pipe}" fill="none" stroke="#7fe0ff" stroke-width="24" stroke-dasharray="44 30" stroke-dashoffset="${-t * 110}"/>` +
      at(x, y + wave(t, 2, i) * 6, pop(t, 0.5 + i * 0.4), panel(280, 260) + at(0, -30, 1, icon) + words(name, 0, 95, 48, INK));
  }).join("");
  return bg("teal") + bubbles(t, 16, 0, 1080, 300, 1700) + sources + tank + label("स्रोत बदला, तो TDS बदल सकता है", 540, 250, t, 2.2, "#063b36", 44);
}

function sceneCare(t, d, m) {
  const steps = [["1", "पानी जाँचिए"], ["2", "सही RO + अल्कलाइन"], ["3", "समय पर सर्विस"]];
  const cards = steps.map(([n, text], i) => at(540, 560 + i * 250, pop(t, 0.3 + i * 0.9),
    panel(860, 200) + `<circle cx="-320" r="66" fill="#0b5e93"/>${words(n, -320, 26, 74)}` + words(text, 80, 20, 58, INK))).join("");
  return bg("night") + bubbles(t, 18, 0, 1080, 300, 1700) + cards + label("तीन ज़रूरी काम", 540, 350, t, 0.1, "#7a3fc0", 56);
}

function sceneVersus(t, d, m) {
  return stage(t, "#2a1a5e", "#7a4fd0") +
    at(290, 900 + wave(t, 2) * 10, 0.86 * out(prog(t, 0, 0.6)), machine(NORMAL, t)) +
    at(790, 900 + wave(t, 2, 2) * 10, 0.86 * out(prog(t, 0.25, 0.6)), machine(ALKALINE, t)) +
    label("नॉर्मल RO", 290, 470, t, 0.6, "#0b5e93", 52) + label("अल्कलाइन RO", 790, 470, t, 0.85, "#1d8a4a", 52) +
    at(540, 900, pop(t, 1.1), `<circle r="90" fill="#ffe23d" ${ink(9)}/><text y="30" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="80" fill="${INK}">VS</text>`, wave(t, 4) * 6) +
    label("फ़र्क क्या है?", 540, 300, t, 0.2, "#c9820a", 60);
}

function sceneAddBack(t, d, m) {
  const minerals = Array.from({ length: 14 }, (_, i) => {
    const k = (t * 0.4 + i / 14) % 1;
    return at(lerp(560, 880, k) + wave(t, 5, i) * 10, 760 + ((i * 67) % 200) - 100 + lerp(0, 330, k * k), 1,
      `<circle r="15" fill="${["#ffd24a", "#8ccf4a", "#ff9b54"][i % 3]}" ${ink(4)}/>`, 0, t > 0.8 ? 1 : 0);
  }).join("");
  const cartridge = at(430, 760, pop(t, 0.3), `<g filter="url(#shadow)"><rect x="-150" y="-230" width="300" height="460" rx="60" fill="#e9fff0" ${ink(10)}/></g><rect x="-150" y="-230" width="300" height="90" rx="40" fill="#1d8a4a" ${ink(9)}/><rect x="-150" y="140" width="300" height="90" rx="40" fill="#1d8a4a" ${ink(9)}/>` +
    Array.from({ length: 12 }, (_, i) => `<circle cx="${-80 + (i % 3) * 80}" cy="${-90 + Math.floor(i / 3) * 65 + wave(t, 3, i) * 6}" r="24" fill="${["#ffd24a", "#8ccf4a", "#ff9b54"][i % 3]}" ${ink(4)}/>`).join(""));
  return bg("teal") + bubbles(t, 16, 0, 1080, 300, 1700) + cartridge + counterTop + at(880, 1330, pop(t, 0.6), glassOfWater(240, 330, 0.3 + 0.55 * prog(t, 0.8, d), t)) + minerals +
    label("मिनरल कार्ट्रिज", 430, 420, t, 0.4, "#1d8a4a", 52) + label("कुछ खनिज वापस", 540, 250, t, 1.2, "#063b36", 56) + label("pH थोड़ा ज़्यादा", 300, 1130, t, 2.4, "#7a3fc0", 48);
}

function sceneTable(t, d, m) {
  const rows = [["घुले नमक कम", "हाँ", "हाँ"], ["खनिज वापस", "नहीं", "हाँ"], ["pH", "कम रहता है", "थोड़ा ज़्यादा"], ["स्वाद", "सादा", "बेहतर लग सकता है"]];
  const head = at(540, 430, pop(t, 0.1), panel(1000, 140, "#0b5e93", "#fff") + words("नॉर्मल", 60, 18, 48) + words("अल्कलाइन", 335, 18, 48));
  const body = rows.map(([name, a, b], i) => at(540, 610 + i * 180, pop(t, 0.4 + i * 0.5),
    panel(1000, 160) + words(name, -320, 16, 42, "#0b5e93") + words(a, 60, 16, a.length > 8 ? 34 : 44, INK) + words(b, 335, 16, b.length > 9 ? 32 : 44, "#1d8a4a"))).join("");
  return bg("night") + bubbles(t, 14, 0, 1080, 300, 1700) + head + body + label("आसान तुलना", 540, 280, t, 0.1, "#7a3fc0", 56);
}

function sceneTwoPrices(t, d, m) {
  const card = (name, big, small, colour) => panel(490, 470, "#fff", colour) + words(name, 0, -140, 52, colour) +
    words(big, 0, 40, big.length > 7 ? 60 : 110, INK) + words(small, 0, 140, 38, "#6b7280");
  return stage(t, "#7a1f10", "#ff8a1f") +
    at(285, 720, pop(t, 0.3), card("नॉर्मल RO", "क़ीमत पूछिए", "WhatsApp पर", "#0b5e93"), -2) +
    at(795, 720, pop(t, 0.7), card("अल्कलाइन RO", "₹6,000", "से शुरू", "#1d8a4a"), 2) +
    at(285, 1170, 0.46 * pop(t, 1), machine(NORMAL, t)) + at(795, 1170, 0.46 * pop(t, 1.2), machine(ALKALINE, t)) +
    at(540, 1160, pop(t, 1.8), `<circle r="130" fill="#1d8a4a" ${ink(8)}/>${words("फ़्री", 0, -10, 66)}${words("इंस्टॉलेशन", 0, 60, 38)}<text y="98" text-anchor="middle" font-family="Nirmala UI" font-size="24" fill="#fff">अल्कलाइन पर</text>`, -8) +
    contactCard(t);
}

function sceneFilter(t, d, m) {
  const dirt = smooth(prog(t, 0.6, d * 0.7));
  const month = 1 + Math.floor(clamp(prog(t, 0.6, d * 0.7), 0, 0.999) * 12);
  const cartridge = (fill) => `<rect x="-140" y="-300" width="280" height="600" rx="50" fill="${fill}" ${ink(10)}/>` +
    Array.from({ length: 9 }, (_, i) => `<path d="M-130 ${-230 + i * 58} h260" stroke="#000" stroke-opacity="0.18" stroke-width="9"/>`).join("") +
    `<rect x="-90" y="-350" width="180" height="60" rx="16" fill="#0b5e93" ${ink(8)}/><rect x="-90" y="290" width="180" height="60" rx="16" fill="#0b5e93" ${ink(8)}/>`;
  return bg("night") + bubbles(t, 16, 0, 1080, 300, 1700) +
    at(360, 880, pop(t, 0.1), cartridge("#f7fbff") + `<g opacity="${dirt}">${cartridge("#9a6b3f")}</g>`) +
    at(800, 700 + wave(t, 2) * 8, pop(t, 0.4), panel(300, 300) + `<rect x="-150" y="-150" width="300" height="80" rx="36" fill="#e8453c"/>` + words("महीना", 0, -95, 40) + words(String(month), 0, 90, 140, INK)) +
    label("फ़िल्टर कब बदला था?", 540, 330, t, 0.2, "#8a1c39", 58) + at(800, 1080, pop(t, 1.6), question(), 10);
}

function sceneReject(t, d, m) {
  const flow = (path, colour) => `<path d="${path}" fill="none" stroke="${INK}" stroke-width="44" stroke-linejoin="round"/><path d="${path}" fill="none" stroke="${colour}" stroke-width="26" stroke-dasharray="40 28" stroke-dashoffset="${-t * 130}" stroke-linejoin="round"/>`;
  const level = 0.15 + 0.65 * prog(t, 0.5, d);
  return tileWall() + flow("M300 760 H150 V1080", "#7fe0ff") + flow("M780 760 H850 V1010", "#c9d2da") + counterTop +
    at(540, 700, 0.85 * out(prog(t, 0, 0.6)), machine(NORMAL, t)) +
    at(150, 1330, pop(t, 0.5), glassOfWater(170, 250, level, t)) + at(850, 1330, pop(t, 0.7), glassOfWater(320, 310, level, t)) +
    label("पीने का पानी", 180, 560, t, 0.9, "#0b5e93", 40) + label("बचा हुआ पानी", 880, 560, t, 1.4, "#8a2c12", 40) +
    label("फेंकिए मत!", 540, 370, t, 0.3, "#e8453c", 66);
}

Object.assign(STAGE, {
  drydam: [sceneDryDam, 1.12, 1.0, 540, 1000],
  districts: [sceneDistricts, 1.0, 1.05, 540, 850],
  sources: [sceneSources, 1.0, 1.05, 540, 850],
  care: [sceneCare, 1.05, 1.0, 540, 850],
  versus: [sceneVersus, 1.1, 1.0, 540, 850],
  addback: [sceneAddBack, 1.0, 1.05, 540, 850],
  table: [sceneTable, 1.0, 1.03, 540, 850],
  twoprices: [sceneTwoPrices, 1.0, 1.03, 540, 700],
  filter: [sceneFilter, 1.08, 1.0, 450, 880],
  reject: [sceneReject, 1.06, 1.0, 540, 900],
});
