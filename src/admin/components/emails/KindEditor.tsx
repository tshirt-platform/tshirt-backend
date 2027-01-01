import { useEffect, useRef, useState } from "react"
import { Button, Input, Text, Textarea } from "@medusajs/ui"
import { preview, type Composed, type KindSetting, type KindView } from "../../lib/emails"
import { Field } from "../payments/Field"

type Props = { info: KindView; value: KindSetting; onChange: (part: Partial<KindSetting>) => void }

const WAIT_MS = 400

/** The text of one email with a preview beside it. The server makes the preview, so it is what customers get */
export function KindEditor({ info, value, onChange }: Props) {
  const subject = value.subject ?? info.subject
  const body = value.body ?? info.body
  const area = useRef<HTMLTextAreaElement>(null)
  const [shown, setShown] = useState<Composed | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    const timer = setTimeout(() => {
      preview(info.kind, { subject, body }).then(
        (made) => {
          if (!live) return
          setShown(made)
          setProblem(null)
        },
        (e: unknown) => live && setProblem(e instanceof Error ? e.message : "Không xem trước được")
      )
    }, WAIT_MS)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [info.kind, subject, body])

  // The text that comes with the platform is not stored, so a later version of it reaches shops that kept it
  const edit = (part: "subject" | "body", text: string) => onChange({ [part]: text === info[part] || text.trim() === "" ? null : text })

  function insert(name: string) {
    const at = area.current?.selectionStart ?? body.length
    const to = area.current?.selectionEnd ?? at
    edit("body", `${body.slice(0, at)}{${name}}${body.slice(to)}`)
    const caret = at + name.length + 2
    requestAnimationFrame(() => {
      area.current?.focus()
      area.current?.setSelectionRange(caret, caret)
    })
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-y-3">
        <Field id={`mail-subject-${info.kind}`} label="Tiêu đề">
          <Input id={`mail-subject-${info.kind}`} value={subject} onChange={(e) => edit("subject", e.target.value)} />
        </Field>
        <Field
          id={`mail-body-${info.kind}`} label="Nội dung"
          hint="Dòng trống tách đoạn. **chữ đậm**, - gạch đầu dòng, [chữ](https://link). Link đứng một mình trên dòng thành nút bấm."
        >
          <Textarea id={`mail-body-${info.kind}`} ref={area} rows={14} className="resize-y" value={body} onChange={(e) => edit("body", e.target.value)} />
        </Field>
        {problem && <Text role="alert" size="small" className="text-ui-fg-error">{problem}</Text>}
        <div>
          <Text size="small" weight="plus">Phần điền sẵn</Text>
          <Text size="small" className="text-ui-fg-subtle mb-2">Bấm để chèn vào nội dung. Khi gửi, mỗi phần được thay bằng thông tin của đơn. Dòng nào không có gì để điền sẽ tự bỏ.</Text>
          <ul className="flex flex-wrap gap-1.5">
            {info.placeholders.map(({ name, label }) => (
              <li key={name}>
                <button
                  type="button" title={`{${name}}`} onClick={() => insert(name)}
                  className="bg-ui-bg-component hover:bg-ui-bg-component-hover txt-compact-small min-h-8 rounded-md border px-2 text-left"
                >
                  {label} <span className="text-ui-fg-muted">{`{${name}}`}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        {(value.subject ?? value.body) !== null && (
          <Button type="button" size="small" variant="secondary" className="w-fit" onClick={() => onChange({ subject: null, body: null })}>
            Dùng lại nội dung gốc
          </Button>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-y-2">
        <Text size="small" weight="plus">Xem trước với đơn ví dụ</Text>
        {shown && <Text size="small" className="text-ui-fg-subtle break-words">Tiêu đề: {shown.subject}</Text>}
        {/* No scripts and no way out of the frame: it only shows */}
        {shown && <iframe title={`Xem trước mail ${info.label}`} sandbox="" srcDoc={shown.html} className="h-[32rem] w-full rounded-lg border bg-white" />}
      </div>
    </div>
  )
}
