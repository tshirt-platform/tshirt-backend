import { useRef } from "react"
import { Plus, Trash } from "@medusajs/icons"
import { Button, IconButton, Input, Text } from "@medusajs/ui"
import type { Place } from "../../lib/places"
import { moved } from "../../lib/site"
import { HrefField } from "./HrefField"
import { MoveButtons } from "./MoveButtons"
import { Card } from "./Shell"

type Link = { label: string; href: string }
type Props = { title: string; text: string; links: Link[]; max: number; places: Place[]; onChange: (links: Link[]) => void }

/** The links of one menu, in order */
export function LinksCard({ title, text, links, max, places, onChange }: Props) {
  const ids = useRowIds(links.length)
  const change = (at: number, part: Partial<Link>) => onChange(links.map((l, i) => (i === at ? { ...l, ...part } : l)))
  return (
    <Card title={title} text={text}>
      {links.length === 0 && <Text size="small" className="text-ui-fg-subtle">Menu này chưa có mục nào.</Text>}
      <ul className="flex flex-col gap-y-3">
        {links.map((link, i) => (
          <li key={ids.list[i]} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-lg border p-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:border-0 md:p-0">
            <Input aria-label={`Chữ của mục ${i + 1}`} placeholder="Chữ hiện trong menu" maxLength={40} value={link.label} onChange={(e) => change(i, { label: e.target.value })} />
            <div className="max-md:col-span-2 max-md:row-start-2">
              <HrefField label={`Nơi dẫn tới của mục ${i + 1}`} value={link.href} places={places} onChange={(href) => change(i, { href })} />
            </div>
            <div className="flex items-center">
              <MoveButtons name={link.label || `mục ${i + 1}`} at={i} count={links.length} onMove={(by) => { ids.move(i, by); onChange(moved(links, i, by)) }} />
              <IconButton size="small" variant="transparent" aria-label={`Bỏ ${link.label || `mục ${i + 1}`}`} onClick={() => { ids.drop(i); onChange(links.filter((_, n) => n !== i)) }}><Trash /></IconButton>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-x-3">
        <Button size="small" variant="secondary" disabled={links.length >= max} onClick={() => onChange([...links, { label: "", href: "" }])}><Plus /> Thêm mục</Button>
        {links.length >= max && <Text size="small" className="text-ui-fg-subtle">Đã đủ {max} mục.</Text>}
      </div>
    </Card>
  )
}

/** Rows have no id of their own, and keyed by their place a field would keep what belonged to another row */
export function useRowIds(count: number) {
  const last = useRef(0)
  const list = useRef<number[]>([])
  while (list.current.length < count) list.current.push(++last.current)
  list.current.length = count
  return {
    list: list.current,
    move: (at: number, by: -1 | 1) => {
      list.current = moved(list.current, at, by)
    },
    drop: (at: number) => {
      list.current = list.current.filter((_, i) => i !== at)
    },
  }
}
