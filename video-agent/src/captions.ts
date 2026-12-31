/** Subtitle file (ASS). libass shapes Devanagari and Gujarati correctly, which FFmpeg's drawtext may not. */
import type { Brand } from "./config.ts";

export type Timed = { show: string; start: number; end: number };

export function assTime(seconds: number): string {
  const cs = Math.round(seconds * 100);
  const h = Math.floor(cs / 360000);
  const m = Math.floor(cs / 6000) % 60;
  const s = Math.floor(cs / 100) % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`;
}

/** "#RRGGBB" to ASS "&H00BBGGRR". */
export function assColor(hex: string): string {
  const [, r, g, b] = /^#?(..)(..)(..)$/.exec(hex) ?? ["", "FF", "FF", "FF"];
  return `&H00${b}${g}${r}`.toUpperCase();
}

const clean = (text: string) => text.replace(/[{}\\]/g, "").replace(/\s*\n\s*/g, "\\N");

export function buildAss(scenes: Timed[], brand: Brand, draft: boolean): string {
  const total = scenes.at(-1)?.end ?? 0;
  const style = (name: string, size: number, colour: string, align: number, marginV: number, border: number) =>
    `Style: ${name},${brand.font},${size},${colour},&H00FFFFFF,&H00000000,&H90000000,1,0,0,0,100,100,0,0,${border},6,0,${align},80,80,${marginV},1`;
  const line = (start: number, end: number, name: string, text: string) =>
    `Dialogue: 0,${assTime(start)},${assTime(end)},${name},,0,0,0,,${text}`;

  return [
    "[Script Info]",
    "ScriptType: v4.00+",
    "PlayResX: 1080",
    "PlayResY: 1920",
    "WrapStyle: 0",
    "",
    "[V4+ Styles]",
    "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding",
    // Margins keep text clear of the Reels buttons and caption area.
    style("Caption", 78, "&H00FFFFFF", 2, 460, 1),
    style("Brand", 46, assColor(brand.accentColor), 8, 120, 1),
    style("Contact", 44, "&H00FFFFFF", 2, 340, 1),
    style("Draft", 40, "&H000000FF", 8, 200, 1),
    "",
    "[Events]",
    "Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text",
    ...scenes.map((s) => line(s.start, s.end, "Caption", clean(s.show))),
    line(0, total, "Brand", clean(brand.name)),
    ...(scenes.length ? [line(scenes.at(-1)!.start, total, "Contact", clean(brand.contactLine))] : []),
    ...(draft ? [line(0, total, "Draft", "DRAFT - NOT FOR POSTING")] : []),
    "",
  ].join("\n");
}
