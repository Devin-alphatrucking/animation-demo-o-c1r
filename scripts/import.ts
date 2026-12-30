/**
 * Import a CSV/JSON file of listings you are permitted to use.
 *   npm run import -- --file data/imports/justdial-bopal.csv --source JUSTDIAL
 *   npm run import -- --file indiamart.csv --source IMPORT --name IndiaMART
 */
import "./_env";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { arg } from "./_env";
import { importFile } from "../src/lib/import-file";
import { prisma } from "../src/lib/db";

async function main() {
  const file = arg("file");
  if (!file) throw new Error("--file is required");
  const source = (arg("source") ?? "IMPORT").toUpperCase();
  if (source !== "JUSTDIAL" && source !== "IMPORT") throw new Error("--source must be JUSTDIAL or IMPORT");
  const res = await importFile(readFileSync(file, "utf8"), basename(file), source, arg("name"));
  console.log(JSON.stringify(res, null, 2));
}
main().finally(() => prisma.$disconnect());
