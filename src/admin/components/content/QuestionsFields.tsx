import { Plus, Trash } from "@medusajs/icons"
import { Button, IconButton, Text } from "@medusajs/ui"
import { MAX_QUESTIONS } from "../../../lib/site/limits"
import { moved } from "../../lib/site"
import { TextField } from "./fields"
import { useRowIds } from "./LinksCard"
import { MoveButtons } from "./MoveButtons"

type Item = { question: string; answer: string }

export function QuestionsFields({ items, onChange }: { items: Item[]; onChange: (items: Item[]) => void }) {
  const ids = useRowIds(items.length)
  return (
    <div className="flex flex-col gap-y-3">
      {items.length === 0 && <Text size="small" className="text-ui-fg-subtle">Chưa có câu hỏi nào.</Text>}
      {items.map((item, i) => {
        const change = (part: Partial<Item>) => onChange(items.map((old, n) => (n === i ? { ...old, ...part } : old)))
        return (
          <div key={ids.list[i]} className="flex flex-col gap-y-3 rounded-lg border p-3">
            <div className="flex items-center justify-between">
              <Text size="small" className="text-ui-fg-subtle">Câu {i + 1}</Text>
              <div className="flex">
                <MoveButtons name={`câu ${i + 1}`} at={i} count={items.length} onMove={(by) => { ids.move(i, by); onChange(moved(items, i, by)) }} />
                <IconButton size="small" variant="transparent" aria-label={`Xoá câu ${i + 1}`} onClick={() => { ids.drop(i); onChange(items.filter((_, n) => n !== i)) }}><Trash /></IconButton>
              </div>
            </div>
            <TextField label="Câu hỏi" max={200} value={item.question} onChange={(question) => change({ question })} />
            <TextField label="Trả lời" max={1500} rows={3} value={item.answer} onChange={(answer) => change({ answer })} />
          </div>
        )
      })}
      <div><Button size="small" variant="secondary" disabled={items.length >= MAX_QUESTIONS} onClick={() => onChange([...items, { question: "", answer: "" }])}><Plus /> Thêm câu hỏi</Button></div>
    </div>
  )
}
