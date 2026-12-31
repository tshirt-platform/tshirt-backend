import { LINE_RANGES } from "../../lib/design-templates/lines"
import type { TemplateLine } from "./templates"

/**
 * A line in the editor. `original` is what it was before its words changed, kept only while nobody has measured how
 * high that was: until then its maxHeight is a guess
 */
export type DraftLine = TemplateLine & { original?: TemplateLine }

const within = (field: keyof typeof LINE_RANGES, value: number) =>
  Math.round(Math.min(LINE_RANGES[field][1], Math.max(LINE_RANGES[field][0], value)))

/** Room for an accent the old words did not have */
const HEADROOM = 1.08
/** Width of a letter for its line's height, roughly, by font. Wide fonts make low lines */
const LETTER: Record<TemplateLine["font"], number> = {
  "Áp phích": 0.51, "Cao": 0.51, "Gọn": 0.68, "Tròn": 0.69, "Khối": 0.75,
  "Khuôn": 0.71, "Cổ điển": 0.69, "Bảng hiệu": 0.57, "Cọ": 0.6, "Viết tay": 0.6,
}

/** How high a line comes out, when the store is not there to say so */
export function guessedHeight(line: TemplateLine): number {
  const letters = Math.max(1, Array.from(line.text.trim()).length)
  return line.width / (letters * (LETTER[line.font] + ((line.spacing ?? 0) / 1000) * 0.7))
}

/**
 * Other words in the place of the old ones. A line is as wide as it was set, so a shorter word would grow over
 * its neighbours: from the first change on it may not get higher than the old words were
 */
export function withWords(line: DraftLine, text: string, height: number | undefined): DraftLine {
  if (line.maxHeight !== undefined || isBlank(line)) return { ...line, text }
  if (height) return { ...line, text, maxHeight: within("maxHeight", height * HEADROOM) }
  return { ...line, text, maxHeight: within("maxHeight", guessedHeight(line) * HEADROOM), original: line }
}

/** What the preview has to draw: the old words while their height is still wanted */
export const toMeasure = (line: DraftLine): TemplateLine => line.original ?? line

/** Puts the real height in the place of the guess */
export function measured(line: DraftLine, height: number | undefined): DraftLine {
  if (!line.original || !height) return line
  const { original, ...rest } = line
  // It may have been made larger or smaller since
  return { ...rest, maxHeight: within("maxHeight", (height * HEADROOM * line.width) / original.width) }
}

/** As it is saved, without what only the editor needs */
export function finished({ original: _, ...line }: DraftLine): TemplateLine {
  return { ...line, text: line.text.trim() }
}

/** Wider or narrower, with the height it may reach in step. Always from the line as it was before the sizing began */
export function withSize(line: DraftLine, width: number): DraftLine {
  const { maxHeight } = line
  return { ...line, width, ...(maxHeight === undefined ? {} : { maxHeight: within("maxHeight", (maxHeight * width) / line.width) }) }
}

export type Sizing = { from: DraftLine; made: DraftLine }

/** One step of a slider. Rounding would add up if every step started from the one before */
export function sized(line: DraftLine, width: number, last: Sizing | null): Sizing {
  const from = last?.made === line ? last.from : line
  return { from, made: withSize(from, width) }
}

export const FIRST_LINE: TemplateLine = { text: "CHỮ CỦA BẠN", font: "Áp phích", color: "ink", width: 640, y: 300, maxHeight: 200 }

/** One more line under the lowest one, in its style */
export function addedLine(lines: DraftLine[]): DraftLine {
  const last = lines.reduce<DraftLine | null>((low, l) => (!low || l.y > low.y ? l : low), null) ?? FIRST_LINE
  return { ...finished(last), text: "DÒNG MỚI", width: 420, maxHeight: 90, y: within("y", last.y + 130) }
}

/** Top to bottom, as they are read on the shirt. The list itself is in the order they are painted */
export const readingOrder = (lines: TemplateLine[]): number[] =>
  lines.map((_, i) => i).sort((a, b) => lines[a].y - lines[b].y)

export const isBlank = (line: TemplateLine) => line.text.trim() === ""

/** Whether the picture of a template changed: its words, their looks or the cloth behind them */
export const looksDifferent = (a: { lines: DraftLine[]; cloth: string }, b: { lines: DraftLine[]; cloth: string }): boolean =>
  JSON.stringify([a.cloth, a.lines.map(finished)]) !== JSON.stringify([b.cloth, b.lines.map(finished)])
