import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { assColor, assTime, buildAss } from "../src/captions.ts";
import { loadBrand, ROOT } from "../src/config.ts";
import { voiceService } from "../src/providers.ts";
import { checkClaims, parseScript } from "../src/script.ts";

const dir = path.join(ROOT, "content", "scripts");
const sample = () => parseScript(readFileSync(path.join(dir, "what-is-ro.json"), "utf8"));

test("every sample script is valid, matches its file name and passes the claim rules", () => {
  for (const file of readdirSync(dir)) {
    const script = parseScript(readFileSync(path.join(dir, file), "utf8"));
    assert.equal(`${script.id}.json`, file);
    assert.deepEqual(checkClaims(script), [], file);
  }
});

test("risky claims are caught in all three languages", () => {
  for (const line of ["Removes all germs", "100% pure", "ये बीमारी का इलाज है", "ડૉક્ટર પણ કહે છે"]) {
    const script = sample();
    script.scenes[0].say = line;
    assert.notEqual(checkClaims(script).length, 0, line);
  }
});

test("evidence scenes require a real photo, and photo names cannot leave the folder", () => {
  const broken = sample();
  broken.scenes[0].realOnly = true;
  assert.throws(() => parseScript(JSON.stringify(broken)), /realOnly/);
  broken.scenes[0].photo = "../../.env";
  assert.throws(() => parseScript(JSON.stringify(broken)), /file name only/);
});

test("subtitle times and colours use ASS formats, and drafts are stamped", () => {
  assert.equal(assTime(3661.5), "1:01:01.50");
  assert.equal(assColor("#22C1F1"), "&H00F1C122");
  const scenes = [{ show: "a\nb {x}", start: 0, end: 2 }];
  assert.match(buildAss(scenes, loadBrand(), true), /DRAFT/);
  const final = buildAss(scenes, loadBrand(), false);
  assert.doesNotMatch(final, /DRAFT/);
  assert.match(final, /a\\Nb x/);
});

test("ElevenLabs is used when its key is set, otherwise Sarvam", () => {
  assert.equal(voiceService({ ELEVENLABS_API_KEY: "a", SARVAM_API_KEY: "b" })?.name, "elevenlabs");
  assert.equal(voiceService({ ELEVENLABS_API_KEY: "", SARVAM_API_KEY: "b" })?.name, "sarvam");
  assert.equal(voiceService({}), undefined);
});
