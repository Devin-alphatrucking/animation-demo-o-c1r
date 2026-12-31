/* AI-themed reels: a friendly robot, and a technician who actually turns up. */
"use strict";

/** Origin is the middle of the body. mood: "happy" | "confused" */
function robot(t, m = 0, mood = "happy") {
  const blink = (t % 2.7) < 0.12 ? 0.15 : 1;
  const eye = (x) => `<ellipse cx="${x}" cy="-210" rx="26" ry="${30 * blink}" fill="#7fe9ff"/><circle cx="${x + 8}" cy="${-220}" r="${7 * blink}" fill="#fff"/>`;
  const mouth = m > 0.08 ? `<ellipse cx="0" cy="-145" rx="30" ry="${6 + m * 24}" fill="#7fe9ff"/>`
    : mood === "confused" ? `<path d="M-40 -140 q20 -18 40 0 t40 0" fill="none" stroke="#7fe9ff" stroke-width="9" stroke-linecap="round"/>`
    : `<path d="M-38 -156 q38 34 76 0" fill="none" stroke="#7fe9ff" stroke-width="10" stroke-linecap="round"/>`;
  const arm = (side) => {
    const lift = mood === "confused" ? -70 : side > 0 ? wave(t, 5) * 40 - 30 : 30;
    const d = `M${side * 130} -10 Q${side * 210} 40 ${side * 205} ${60 + lift}`;
    return limb(d, "#b9c7d4", 40) + `<circle cx="${side * 205}" cy="${60 + lift}" r="34" fill="#1d9bf0" ${ink(6)}/>`;
  };
  return `<g transform="translate(0 ${wave(t, 2.4) * 10})">${arm(-1)}${arm(1)}
    <rect x="-90" y="150" width="60" height="110" rx="24" fill="#b9c7d4" ${ink(6)}/><rect x="30" y="150" width="60" height="110" rx="24" fill="#b9c7d4" ${ink(6)}/>
    <rect x="-135" y="-70" width="270" height="250" rx="70" fill="url(#steel)" ${ink(8)}/><circle cy="45" r="55" fill="#0b5e93" ${ink(6)}/>${words("AI", 0, 65, 58)}
    <rect x="-24" y="-105" width="48" height="50" fill="#8fa3b3" ${ink(5)}/>
    <path d="M0 -318 v-50" ${ink(9)}/><circle cy="-382" r="22" fill="${Math.floor(t * 3) % 2 ? "#ffe23d" : "#ff5a4d"}" ${ink(6)}/>
    <rect x="-160" y="-325" width="320" height="235" rx="76" fill="url(#steel)" ${ink(8)}/><rect x="-118" y="-275" width="236" height="160" rx="50" fill="#17304a" ${ink(5)}/>
    ${eye(-54)}${eye(54)}${mouth}</g>`;
}

const wrench = `<path d="M-14 -20 L-14 80 a14 14 0 0 0 28 0 V-20 C 48 -32 52 -76 22 -94 V-54 H-22 V-94 C -52 -76 -48 -32 -14 -20Z" fill="url(#steel)" ${ink(6)}/>`;

function technician(t, m) {
  const cap = `<g transform="translate(0 -128)"><path d="M-128 20 C -128 -96 128 -96 128 20Z" fill="#0b5e93" ${ink(7)}/><rect x="-10" y="6" width="190" height="34" rx="17" fill="#0b5e93" ${ink(6)}/></g>`;
  const who = meera({ t, mouth: m, mood: "happy", glasses: false, kurta: "#1d7fc4", sleeve: "#166aa8", armL: [16, 8], armR: [55, 140] });
  return who + cap + at(235, 215, 0.9, wrench, 25 + wave(t, 6) * 14);
}

function sceneAiWorld(t, d, m) {
  const icons = [
    `<rect x="-38" y="-66" width="76" height="132" rx="16" fill="#2f3b46" ${ink(6)}/><rect x="-28" y="-52" width="56" height="94" fill="#7fe0ff"/>`,
    `<path d="M-70 10 q10 -55 50 -55 h40 q35 0 50 40 q20 5 20 30 v20 h-160Z" fill="#e8453c" ${ink(6)}/><circle cx="-38" cy="48" r="20" fill="${INK}"/><circle cx="48" cy="48" r="20" fill="${INK}"/>`,
    `<path d="M-64 0 L0 -60 L64 0 V60 H-64Z" fill="#ffc83d" ${ink(6)}/><rect x="-18" y="14" width="36" height="46" fill="#8e5630" ${ink(4)}/>`,
    `<path d="M-20 34 V-48 L48 -62 V20" fill="none" ${ink(14)}/><ellipse cx="-36" cy="36" rx="26" ry="20" fill="#7a3fc0" ${ink(5)}/><ellipse cx="32" cy="22" rx="26" ry="20" fill="#7a3fc0" ${ink(5)}/>`,
  ];
  const orbit = icons.map((icon, i) => {
    const a = t * 0.9 + (i * Math.PI) / 2;
    return at(540 + Math.cos(a) * 390, 880 + Math.sin(a) * 330, pop(t, 0.3 + i * 0.3), `<circle r="100" fill="#fff" ${ink(8)}/>${icon}`);
  }).join("");
  return stage(t, "#14124a", "#4a3fc4") + at(540, 930, 1.05 * pop(t, 0), robot(t, m)) + orbit + label("AI आ गया हर जगह!", 540, 330, t, 0.2, "#7a3fc0", 66);
}

function sceneRobotWater(t, d, m) {
  return stage(t, "#06403a", "#2aa893") + counterTop + at(330, 1040, 0.95, robot(t, m, "confused")) +
    at(800, 1330, pop(t, 0.3), glassOfWater(330, 450, 0.7, t)) +
    at(560, 560 + wave(t, 2) * 14, pop(t, 0.9), question(), -10) +
    at(800, 640, pop(t, 2), `<circle r="120" fill="#e8453c" ${ink(9)}/><path d="M-55 -55 L55 55 M55 -55 L-55 55" stroke="#fff" stroke-width="34" stroke-linecap="round"/>`) +
    label("पानी साफ़ नहीं कर सकता", 540, 330, t, 1.4, "#8a1c39", 56);
}

function sceneDoor(t, d, m) {
  const door = `<rect x="-200" y="-470" width="400" height="940" rx="16" fill="#8e5630" ${ink(10)}/><rect x="-150" y="-410" width="300" height="360" rx="12" fill="none" ${ink(8)}/><rect x="-150" y="20" width="300" height="380" rx="12" fill="none" ${ink(8)}/><circle cx="140" cy="0" r="24" fill="#ffd24a" ${ink(5)}/>`;
  const knock = (t % 1.2) < 0.6 ? 1 : 0;
  return tileWall() + counterTop + at(800, 860, 1, door) +
    at(300, 940, pop(t, 0.2), `<g filter="url(#shadow)"><rect x="-240" y="-440" width="480" height="780" rx="60" fill="#2f3b46" ${ink(10)}/></g><rect x="-210" y="-390" width="420" height="680" rx="30" fill="#dff3ff"/>${at(0, 40, 0.72, robot(t, m, "confused"))}`) +
    at(580, 700, 1.1 * knock, words("ठक!", 0, 0, 74, "#8a2c12")) + label("घर नहीं आएगा!", 540, 340, t, 0.8, "#8a1c39", 66);
}

function sceneGerms(t, d, m) {
  const germ = (c, i) => `${Array.from({ length: 10 }, (_, k) => `<path d="M0 -38 v-20" transform="rotate(${k * 36})" stroke="${c}" stroke-width="10" stroke-linecap="round"/>`).join("")}<circle r="40" fill="${c}" ${ink(5)}/><circle cx="-13" cy="-7" r="8" fill="#fff"/><circle cx="13" cy="-7" r="8" fill="#fff"/><circle cx="-12" cy="-6" r="4" fill="${INK}"/><circle cx="12" cy="-6" r="4" fill="${INK}"/><path d="M-24 -26 l18 10 M24 -26 l-18 10" ${ink(5)}/><path d="M-14 18 q14 -10 28 0" fill="none" ${ink(5)}/>`;
  const germs = [[230, 620], [850, 700], [180, 1010], [880, 1080], [310, 1230], [760, 1270]].map(([x, y], i) =>
    at(x + wave(t, 2, i) * 26, y + wave(t, 2.7, i) * 22, pop(t, 0.8 + i * 0.35) * (0.9 + (i % 3) * 0.2), germ(["#8ccf4a", "#c470d8", "#ff9b54"][i % 3], i), t * 30 * (i % 2 ? 1 : -1))).join("");
  const filter = `<rect x="-140" y="-300" width="280" height="600" rx="50" fill="#8a5c34" ${ink(10)}/>` + Array.from({ length: 9 }, (_, i) => `<path d="M-130 ${-230 + i * 58} h260" stroke="#000" stroke-opacity="0.22" stroke-width="10"/>`).join("") +
    `<rect x="-90" y="-350" width="180" height="60" rx="16" fill="#0b5e93" ${ink(8)}/><rect x="-90" y="290" width="180" height="60" rx="16" fill="#0b5e93" ${ink(8)}/>`;
  return stage(t, "#3a0d12", "#a8322a") + at(540, 920, pop(t, 0.1), filter) + germs +
    label("पुराना फ़िल्टर = ख़तरा", 540, 330, t, 0.3, "#e8453c", 60);
}

function sceneFaceoff(t, d, m) {
  return stage(t, "#2a1a5e", "#7a4fd0") + at(280, 1000 + (1 - out(prog(t, 0, 0.6))) * 600, 0.78, robot(t, m)) +
    at(800, 900 + (1 - out(prog(t, 0.3, 0.6))) * 600, 0.72, technician(t, 0)) +
    at(540, 780, pop(t, 1), `<circle r="100" fill="#ffe23d" ${ink(9)}/><text y="32" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="88" fill="${INK}">VS</text>`, wave(t, 4) * 8) +
    label("AI रोबोट", 280, 440, t, 0.6, "#0b5e93", 50) + label("RO टेक्नीशियन", 800, 440, t, 0.9, "#1d8a4a", 50) + label("महा-मुक़ाबला!", 540, 290, t, 0.1, "#c9820a", 62);
}

function sceneTechWork(t, d, m) {
  const tasks = ["फ़िल्टर बदला", "TDS जाँचा", "रिसाव बंद"];
  const list = tasks.map((task, i) => at(760, 620 + i * 190, pop(t, 0.6 + i * 1.1), `<g filter="url(#shadow)"><rect x="-260" y="-70" width="520" height="140" rx="36" fill="#fff" stroke="#4cc36b" stroke-width="9"/></g>
    <circle cx="-180" r="46" fill="#1d8a4a"/><path d="M-202 2 l16 17 30 -36" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>${words(task, 50, 18, 48, INK)}`)).join("");
  return stage(t, "#06403a", "#2aa893") + at(270, 900, 0.82, technician(t, m)) + list + label("असली काम", 540, 320, t, 0.2, "#063b36", 62);
}

function sceneAiChat(t, d, m, beat) {
  const bubble = (y, text, mine, start) => at(mine ? 640 : 440, y, pop(t, start),
    `<g filter="url(#shadow)"><rect x="-340" y="-85" width="680" height="170" rx="50" fill="${mine ? "#0b5e93" : "#fff"}" ${ink(7)}/></g>` +
    text.map((line, i) => words(line, 0, (text.length === 1 ? 18 : -10 + i * 62), 48, mine ? "#fff" : INK)).join(""));
  return stage(t, "#14124a", "#4a3fc4") + bubble(520, beat.data.ask, true, 0.2) + bubble(750, beat.data.reply, false, 1.4) +
    at(830, 1130, 0.56 * pop(t, 0.8), robot(t, m)) + at(260, 1150, 0.55, meera({ t, mouth: 0, mood: t > 2.4 ? "wow" : "think", legs: false, armL: [12, -145], armR: [14, 6] })) +
    label("AI से पूछा…", 540, 300, t, 0, "#7a3fc0", 60);
}

Object.assign(STAGE, {
  aiworld: [sceneAiWorld, 1.1, 1.0, 540, 880],
  robotwater: [sceneRobotWater, 1.0, 1.05, 540, 850],
  door: [sceneDoor, 1.08, 1.0, 540, 850],
  germs: [sceneGerms, 1.0, 1.08, 540, 900],
  faceoff: [sceneFaceoff, 1.06, 1.0, 540, 850],
  techwork: [sceneTechWork, 1.0, 1.04, 540, 850],
  aichat: [sceneAiChat, 1.0, 1.04, 540, 850],
});
