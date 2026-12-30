import { importFile } from "@/lib/import-file";

export const maxDuration = 300;

export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get("file");
  const source = String(form.get("source") ?? "IMPORT");
  const name = String(form.get("sourceName") ?? "").trim() || undefined;
  if (!(file instanceof File)) return Response.json({ error: "Choose a CSV or JSON file." }, { status: 400 });
  if (source !== "JUSTDIAL" && source !== "IMPORT") return Response.json({ error: "Invalid source" }, { status: 400 });
  if (file.size > 20 * 1024 * 1024) return Response.json({ error: "File is larger than 20 MB." }, { status: 400 });
  try {
    const res = await importFile(await file.text(), file.name, source, name);
    return Response.json(res);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
