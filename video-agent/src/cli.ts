/**
 *   node src/cli.ts make [script-id]   render one script, or every script not yet rendered
 *   node src/cli.ts make --draft       free preview: no paid calls, silent, plain cards
 *   node src/cli.ts approve <id>       mark a reviewed video ready to post
 *   node src/cli.ts status
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildAss, type Timed } from "./captions.ts";
import { loadBrand, loadEnv, ROOT, type Brand } from "./config.ts";
import { picture, speak, voiceService } from "./providers.ts";
import { assemble, duration, renderScene, type Visual } from "./render.ts";
import { checkClaims, parseScript, type Scene, type Script } from "./script.ts";

const SCRIPTS = path.join(ROOT, "content", "scripts");
const PHOTOS = path.join(ROOT, "assets", "photos");
const REVIEW = path.join(ROOT, "output", "review");
const APPROVED = path.join(ROOT, "output", "approved");
const CARDS = ["0x0B3C5D", "0x1D6E8C", "0x14505C", "0x2B4C7E"];

function readScript(id: string): Script {
  const script = parseScript(readFileSync(path.join(SCRIPTS, `${id}.json`), "utf8"));
  if (script.id !== id) throw new Error(`File ${id}.json has id "${script.id}"; they must match`);
  return script;
}

function asset(name: string, what: string): string | null {
  if (!name) return null;
  const file = path.resolve(ROOT, name);
  if (!existsSync(file)) throw new Error(`${what} not found: ${file}`);
  return file;
}

async function visualFor(scene: Scene, index: number, brand: Brand, key: string | undefined): Promise<Visual> {
  if (scene.photo) {
    const file = path.join(PHOTOS, scene.photo);
    if (existsSync(file)) return { kind: /\.(mp4|mov)$/i.test(file) ? "video" : "image", file };
    if (key !== undefined) throw new Error(`Add your photo or clip: assets/photos/${scene.photo}`);
  }
  if (key === undefined) return { kind: "card", colour: CARDS[index % CARDS.length] };
  const who = scene.character ? ` Main character: ${brand.character}.` : "";
  return { kind: "image", file: await picture(`${brand.imageStyle}${who} Scene: ${scene.image}`, brand, key) };
}

async function make(id: string, forceDraft: boolean): Promise<void> {
  const script = readScript(id);
  const claims = checkClaims(script);
  if (claims.length) throw new Error(`Blocked by claim rules:\n  ${claims.join("\n  ")}`);

  const brand = loadBrand();
  const service = forceDraft ? undefined : voiceService();
  const gemini = forceDraft ? undefined : process.env.GEMINI_API_KEY;
  const draft = !service || !gemini || brand.name === "YOUR BRAND";

  const work = path.join(ROOT, "output", "work", id);
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });

  const clips: string[] = [];
  const timed: Timed[] = [];
  let clock = 0;
  for (const [i, scene] of script.scenes.entries()) {
    const voice = service ? await speak(scene.say, script.language, brand, service) : null;
    // Drafts have no voice, so estimate reading time.
    const spoken = voice ? await duration(voice, work) : Math.max(2.5, scene.say.length / 14);
    const clip = `scene-${i + 1}.mp4`;
    await renderScene(await visualFor(scene, i, brand, gemini || undefined), voice, spoken + 0.35, i, clip, work);
    const length = await duration(clip, work);
    clips.push(clip);
    timed.push({ show: scene.show, start: clock, end: clock + length });
    clock += length;
  }

  writeFileSync(path.join(work, "captions.ass"), buildAss(timed, brand, draft));
  await assemble(clips, "captions.ass", asset(brand.logo, "Logo"), asset(brand.music, "Music"), "video.mp4", work);

  const out = path.join(REVIEW, id);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  copyFileSync(path.join(work, "video.mp4"), path.join(out, "video.mp4"));
  writeFileSync(path.join(out, "post.txt"), `${script.caption}\n\n${brand.contactLine}\n\n${script.hashtags.join(" ")}\n`);
  writeFileSync(path.join(out, "meta.json"), JSON.stringify({ id, title: script.title, draft }, null, 2));
  rmSync(work, { recursive: true, force: true });

  console.log(`${draft ? "DRAFT" : "Ready for review"}: ${path.join(out, "video.mp4")} (${clock.toFixed(1)} s)`);
}

function approve(id: string): void {
  if (!/^[a-z0-9-]+$/.test(id ?? "")) throw new Error("Usage: approve <script-id>");
  const from = path.join(REVIEW, id);
  if (!existsSync(from)) throw new Error(`Nothing to approve: ${from}`);
  const meta = JSON.parse(readFileSync(path.join(from, "meta.json"), "utf8")) as { draft: boolean };
  if (meta.draft) throw new Error("This is a draft. Add API keys and your brand name, then run make again.");
  mkdirSync(APPROVED, { recursive: true });
  const to = path.join(APPROVED, id);
  if (existsSync(to)) throw new Error(`Already approved: ${to}`);
  renameSync(from, to);
  console.log(`Approved. Upload ${path.join(to, "video.mp4")} in Meta Business Suite with the text in post.txt.`);
}

const scriptIds = () => readdirSync(SCRIPTS).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();

async function main(): Promise<void> {
  loadEnv();
  const [command, ...rest] = process.argv.slice(2);
  const draft = rest.includes("--draft");
  const id = rest.find((a) => !a.startsWith("--"));

  if (command === "make") {
    const ids = id ? [id] : scriptIds().filter((s) => !existsSync(path.join(REVIEW, s)) && !existsSync(path.join(APPROVED, s)));
    if (!ids.length) console.log("No new scripts to render.");
    // One bad script must not stop the rest of the batch.
    for (const each of ids) {
      try {
        await make(each, draft);
      } catch (error) {
        console.error(`${each}: ${(error as Error).message}`);
        process.exitCode = 1;
      }
    }
  } else if (command === "approve") {
    approve(id!);
  } else if (command === "status") {
    for (const s of scriptIds()) {
      const state = existsSync(path.join(APPROVED, s)) ? "approved" : existsSync(path.join(REVIEW, s)) ? "to review" : "not rendered";
      console.log(`${state.padEnd(13)} ${s}`);
    }
  } else {
    console.log("Commands: make [id] [--draft] | approve <id> | status");
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
