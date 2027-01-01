import { useId, useRef, useState } from "react"
import { Label, Text } from "@medusajs/ui"
import { markdownProblem } from "../../../lib/site/markdown-check"
import { insertedBlock, type Field } from "../../lib/markdown-edit"
import { problemText, uploadSitePicture } from "../../lib/site"
import { readySitePicture } from "../../lib/site-picture"
import { MarkdownToolbar } from "./MarkdownToolbar"
import { MarkdownView } from "./MarkdownView"

type Props = {
  label: string
  value: string
  max: number
  rows: number
  onChange: (value: string) => void
  placeholders?: { name: string; label: string }[]
  /** Turns what is written into what is shown, such as with the shop's details filled in */
  shown?: (value: string) => string
}

/** A text with its tools, and next to it what customers will see */
export function MarkdownEditor({ label, value, max, rows, onChange, placeholders, shown = (v) => v }: Props) {
  const id = useId()
  const area = useRef<HTMLTextAreaElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const problem = error ?? markdownProblem(value)

  /** Through the browser's own typing, so that Ctrl+Z takes it back */
  function edit(make: (field: Field) => Field) {
    const el = area.current
    if (!el) return
    const next = make({ text: el.value, start: el.selectionStart, end: el.selectionEnd })
    if (next.text.length > max) return setError(`Nội dung dài tối đa ${max.toLocaleString("vi-VN")} ký tự.`)
    el.focus()
    el.select()
    // Nothing promises that the browser typed it all, such as while a closing menu still holds the focus
    if (!document.execCommand("insertText", false, next.text) || el.value !== next.text) onChange(next.text)
    requestAnimationFrame(() => el.setSelectionRange(next.start, next.end))
  }

  async function addPicture(file: File) {
    setBusy(true)
    setError(null)
    try {
      const url = await uploadSitePicture(await readySitePicture(file, "content"), "content")
      const name = file.name.replace(/\.\w+$/, "").replace(/[[\]\\]/g, " ").trim()
      edit((f) => insertedBlock(f, `![${name}](${url})`))
    } catch (e) {
      setError(problemText(e, "Chưa tải được ảnh này lên."))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col">
        <Label htmlFor={id} size="small" weight="plus" className="mb-1.5">{label}</Label>
        <MarkdownToolbar onEdit={edit} onPicture={(file) => void addPicture(file)} busy={busy} placeholders={placeholders} />
        <textarea
          ref={area}
          id={id}
          rows={rows}
          maxLength={max}
          value={value}
          onChange={(e) => {
            setError(null)
            onChange(e.target.value)
          }}
          className="bg-ui-bg-field focus-visible:border-ui-border-interactive text-ui-fg-base w-full resize-y rounded-b-md border p-3 font-mono text-sm leading-relaxed outline-none"
        />
        {problem && <p role="alert" className="text-ui-fg-error mt-1.5 text-sm">{problem}</p>}
      </div>
      <div className="flex min-w-0 flex-col">
        <Text size="small" weight="plus" className="mb-1.5">Khách sẽ thấy</Text>
        <div className="bg-ui-bg-base overflow-y-auto rounded-md border p-4 text-sm" style={{ maxHeight: `${rows * 1.5 + 6}rem` }}>
          {value.trim() ? <MarkdownView source={shown(value)} /> : <Text size="small" className="text-ui-fg-muted">Chưa có nội dung.</Text>}
        </div>
      </div>
    </div>
  )
}
