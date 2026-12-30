import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { join } from "node:path";

// Tests use their own throw-away prisma/test.db (never prisma/dev.db): delete it and
// create a fresh schema each run.
export default function setup() {
  for (const f of ["test.db", "test.db-journal"]) rmSync(join(process.cwd(), "prisma", f), { force: true });
  execSync("npx prisma db push --skip-generate", {
    env: { ...process.env, DATABASE_URL: "file:./test.db" },
    stdio: "ignore",
  });
}
