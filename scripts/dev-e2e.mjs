// Dev server against the throw-away prisma/e2e.db (for UI testing without touching dev.db).
import { spawn } from "node:child_process";
const child = spawn("npx", ["next", "dev", "--port", "3101"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, DATABASE_URL: "file:./e2e.db", WEBSITE_ENRICHMENT: "false" },
});
child.on("exit", (code) => process.exit(code ?? 0));
