"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { mergeBusinesses } from "@/lib/ingest";

export async function mergePair(formData: FormData) {
  const id = String(formData.get("id"));
  const keep = String(formData.get("keep"));
  const dup = await prisma.possibleDuplicate.findUnique({ where: { id } });
  if (!dup || dup.status !== "OPEN") return;
  const drop = keep === dup.businessAId ? dup.businessBId : dup.businessAId;
  await mergeBusinesses(keep, drop);
  await prisma.possibleDuplicate.update({ where: { id }, data: { status: "MERGED" } });
  revalidatePath("/duplicates");
}

export async function dismissPair(formData: FormData) {
  await prisma.possibleDuplicate.update({ where: { id: String(formData.get("id")) }, data: { status: "DISMISSED" } });
  revalidatePath("/duplicates");
}
