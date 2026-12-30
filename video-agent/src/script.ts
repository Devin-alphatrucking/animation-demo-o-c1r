/** The video script format written by the daily Claude task, and the checks run before rendering. */

export type Scene = {
  /** Spoken line. */
  say: string;
  /** Short on-screen caption. */
  show: string;
  /** English description of the picture to generate. */
  image?: string;
  /** Put the recurring brand character in the generated picture. */
  character?: boolean;
  /** Your own photo or phone clip in assets/photos, used instead of a generated picture. */
  photo?: string;
  /** The scene shows evidence (water test, product, customer): only a real photo or clip is allowed. */
  realOnly?: boolean;
};

export type Script = {
  id: string;
  series: string;
  language: "hi-IN" | "gu-IN" | "en-IN";
  title: string;
  caption: string;
  hashtags: string[];
  scenes: Scene[];
};

const LANGUAGES = ["hi-IN", "gu-IN", "en-IN"];

export function parseScript(json: string): Script {
  const s = JSON.parse(json) as Script;
  const problems: string[] = [];
  const text = (v: unknown) => typeof v === "string" && v.trim().length > 0;

  if (!text(s.id) || !/^[a-z0-9-]+$/.test(s.id)) problems.push("id must use only a-z, 0-9 and -");
  if (!text(s.series)) problems.push("series is missing");
  if (!LANGUAGES.includes(s.language)) problems.push(`language must be one of ${LANGUAGES.join(", ")}`);
  if (!text(s.title)) problems.push("title is missing");
  if (!text(s.caption)) problems.push("caption is missing");
  if (!Array.isArray(s.hashtags)) problems.push("hashtags must be a list");
  if (!Array.isArray(s.scenes) || s.scenes.length === 0) {
    problems.push("scenes is empty");
  } else {
    s.scenes.forEach((scene, i) => {
      const at = `scene ${i + 1}`;
      if (!text(scene.say)) problems.push(`${at}: say is missing`);
      else if (scene.say.length > 500) problems.push(`${at}: say is over 500 characters`);
      if (!text(scene.show)) problems.push(`${at}: show is missing`);
      if (!text(scene.image) && !text(scene.photo)) problems.push(`${at}: needs image or photo`);
      if (scene.realOnly && !text(scene.photo)) problems.push(`${at}: realOnly needs your own photo or clip`);
      if (scene.photo && /[\\/]/.test(scene.photo)) problems.push(`${at}: photo must be a file name only`);
    });
  }

  if (problems.length) throw new Error(`Invalid script:\n  ${problems.join("\n  ")}`);
  return s;
}

/**
 * A keyword net for claims that must not be published without proof. It catches common wordings only;
 * it is not a legal review, so a person still approves every video.
 */
const CLAIM_RULES: { pattern: RegExp; why: string }[] = [
  { pattern: /100\s*(%|percent|प्रतिशत|ટકા)/i, why: "absolute 100% claim" },
  { pattern: /\b(cures?|cured|heals?)\b|इलाज|ठीक कर|ઈલાજ|ઇલાજ|મટાડ/i, why: "claims to cure something" },
  { pattern: /prevents?\s+(all\s+)?(disease|illness|cancer)|बीमारियों से बचा|રોગોથી બચાવ/i, why: "claims to prevent disease" },
  { pattern: /doctor[\s-]*(recommended|approved)|डॉक्टर|ડૉક્ટર|ડોક્ટર/i, why: "doctor endorsement" },
  { pattern: /removes?\s+(all|every)\b|सारे (कीटाणु|बैक्टीरिया)|બધા (જંતુ|બેક્ટેરિયા)/i, why: "claims to remove everything" },
  { pattern: /guarantee|गारंटी|ગેરંટી/i, why: "guarantee" },
];

export function checkClaims(script: Script): string[] {
  const parts: [string, string][] = [
    ["title", script.title],
    ["caption", script.caption],
    ["hashtags", script.hashtags.join(" ")],
    ...script.scenes.flatMap((s, i): [string, string][] => [
      [`scene ${i + 1} voice`, s.say],
      [`scene ${i + 1} on-screen text`, s.show],
    ]),
  ];
  return parts.flatMap(([where, value]) =>
    CLAIM_RULES.filter((r) => r.pattern.test(value)).map((r) => `${where}: ${r.why} ("${value}")`),
  );
}
