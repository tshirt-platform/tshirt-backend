import { Fragment, useRef, type ReactNode } from "react"
import { Link as LinkIcon, ListBullet, Photo } from "@medusajs/icons"
import { DropdownMenu } from "@medusajs/ui"
import { inserted, insertedBlock, marked, wrapped, type Field } from "../../lib/markdown-edit"

type Props = {
  onEdit: (edit: (field: Field) => Field) => void
  onPicture: (file: File) => void
  busy: boolean
  /** Details of the shop a page can ask for; none where they are not filled in */
  placeholders?: { name: string; label: string }[]
}

// "relative" keeps the hidden file input in place: without it, focusing that one scrolls the whole page
const TOOL = "relative hover:bg-ui-bg-base-hover flex h-8 min-w-8 shrink-0 items-center justify-center gap-x-1 rounded-md px-2 text-sm"
const TABLE = "| Cột 1 | Cột 2 |\n| --- | --- |\n| Ô 1 | Ô 2 |"

const TOOLS: { label: string; face: ReactNode; edit: (f: Field) => Field }[][] = [
  [
    { label: "Dòng tiêu đề", face: <span className="font-semibold">Tiêu đề</span>, edit: (f) => marked(f, () => "## ") },
    { label: "Dòng tiêu đề nhỏ", face: <span className="text-xs font-semibold">Nhỏ hơn</span>, edit: (f) => marked(f, () => "### ") },
  ],
  [
    { label: "In đậm", face: <b>B</b>, edit: (f) => wrapped(f, "**", "chữ đậm") },
    { label: "In nghiêng", face: <i className="font-serif">I</i>, edit: (f) => wrapped(f, "*", "chữ nghiêng") },
  ],
  [
    { label: "Danh sách", face: <ListBullet />, edit: (f) => marked(f, () => "- ") },
    { label: "Danh sách đánh số", face: "1.", edit: (f) => marked(f, (i) => `${i + 1}. `) },
    { label: "Trích dẫn", face: "“ ”", edit: (f) => marked(f, () => "> ") },
    { label: "Bảng", face: "Bảng", edit: (f) => insertedBlock(f, TABLE) },
  ],
  [
    { label: "Chèn link", face: <LinkIcon />, edit: (f) => inserted(f, `[${f.text.slice(f.start, f.end) || "chữ hiện ra"}](https://)`, "https://") },
  ],
]

export function MarkdownToolbar({ onEdit, onPicture, busy, placeholders = [] }: Props) {
  const chosen = useRef<string | null>(null)
  return (
    <div role="toolbar" aria-label="Định dạng" className="bg-ui-bg-subtle flex flex-wrap items-center gap-0.5 rounded-t-md border border-b-0 p-1">
      {TOOLS.map((group, n) => (
        <Fragment key={n}>
          {n > 0 && <span aria-hidden className="bg-ui-border-base mx-0.5 h-5 w-px" />}
          {group.map(({ label, face, edit }) => (
            // Keeps the focus, and with it the selection, in the text
            <button key={label} type="button" title={label} aria-label={label} className={TOOL} onMouseDown={(e) => e.preventDefault()} onClick={() => onEdit(edit)}>{face}</button>
          ))}
        </Fragment>
      ))}
      <label title="Chèn ảnh" className={`${TOOL} focus-within:shadow-borders-focus cursor-pointer`}>
        <Photo /> <span className="text-xs">{busy ? "Đang tải…" : "Ảnh"}</span>
        <input
          type="file"
          accept="image/png,image/webp,image/jpeg"
          aria-label="Chèn ảnh"
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = "" // so the same file can be chosen again
            if (file) onPicture(file)
          }}
        />
      </label>
      {placeholders.length > 0 && (
        <DropdownMenu>
          <DropdownMenu.Trigger className={TOOL} title="Chèn thông tin cửa hàng, tự đổi theo trang Liên hệ">+ Thông tin cửa hàng</DropdownMenu.Trigger>
          <DropdownMenu.Content
            // An open menu keeps the focus to itself, so the text can only be changed once it has closed
            onCloseAutoFocus={(e) => {
              const name = chosen.current
              chosen.current = null
              if (name === null) return
              e.preventDefault()
              onEdit((f) => inserted(f, `{${name}}`))
            }}
          >
            {placeholders.map((p) => <DropdownMenu.Item key={p.name} onClick={() => { chosen.current = p.name }}>{p.label}</DropdownMenu.Item>)}
          </DropdownMenu.Content>
        </DropdownMenu>
      )}
    </div>
  )
}
