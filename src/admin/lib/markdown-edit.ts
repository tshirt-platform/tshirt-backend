/** A text field's content and what is selected in it */
export type Field = { text: string; start: number; end: number }

/** Whether these marks are around the selection. "**" and "*" are told apart by how many stars there are */
function has({ text, start, end }: Field, mark: string): boolean {
  const star = mark[0]
  let n = 0
  while (text[start - 1 - n] === star && text[end + n] === star) n++
  return mark.length === 1 ? n % 2 === 1 : n >= mark.length
}

/** Puts marks around the selection, or takes them off when they are there already */
export function wrapped({ text, start, end }: Field, mark: string, sample: string): Field {
  const inner = text.slice(start, end)
  const n = mark.length
  if (inner && has({ text, start, end }, mark)) {
    return { text: text.slice(0, start - n) + inner + text.slice(end + n), start: start - n, end: end - n }
  }
  const words = inner.trim() || sample
  const before = inner.slice(0, inner.length - inner.trimStart().length)
  const after = inner.trim() ? inner.slice(inner.trimEnd().length) : ""
  const from = start + before.length + n
  return { text: `${text.slice(0, start)}${before}${mark}${words}${mark}${after}${text.slice(end)}`, start: from, end: from + words.length }
}

const LINE_MARK = /^(#{1,6} |- |\d+\. |> )/

/** Starts every selected line with a mark; a line that had another one loses it, and one that had this one too */
export function marked({ text, start, end }: Field, markOf: (index: number) => string): Field {
  const from = text.slice(0, start).lastIndexOf("\n") + 1
  const stop = text.indexOf("\n", end)
  const to = stop < 0 ? text.length : stop
  const lines = text.slice(from, to).split("\n")
  const all = lines.every((line, i) => line.startsWith(markOf(i)))
  const next = lines.map((line, i) => (all ? "" : markOf(i)) + line.replace(LINE_MARK, "")).join("\n")
  return { text: text.slice(0, from) + next + text.slice(to), start: from, end: from + next.length }
}

/** Puts something in place of the selection, and selects the part of it that is still to be written */
export function inserted({ text, start, end }: Field, piece: string, select?: string): Field {
  const at = select ? piece.indexOf(select) : piece.length
  return { text: text.slice(0, start) + piece + text.slice(end), start: start + at, end: start + at + (select?.length ?? 0) }
}

/** Puts something on lines of its own, after the line the selection ends in: never in the middle of a sentence */
export function insertedBlock({ text, end }: Field, piece: string): Field {
  const stop = text.indexOf("\n", end)
  const before = text.slice(0, stop < 0 ? text.length : stop).trimEnd()
  const after = text.slice(stop < 0 ? text.length : stop).replace(/^\s*\n/, "")
  const start = before ? `${before}\n\n${piece}\n` : `${piece}\n`
  return { text: start + (after ? `\n${after}` : ""), start: start.length, end: start.length }
}

/** "Chính sách đổi trả" becomes "chinh-sach-doi-tra" */
export const slugOf = (title: string): string =>
  title.normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80).replace(/^-+|-+$/g, "")
