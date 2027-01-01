import { Plus } from "@medusajs/icons"
import { Button, Heading, Text } from "@medusajs/ui"
import { MAX_LINES } from "../../../lib/design-templates/lines"
import { addedLine, readingOrder, type DraftLine } from "../../lib/template-lines"
import { LineEditor } from "./LineEditor"
import { useFontNames } from "./useFontNames"

type Props = {
  lines: DraftLine[]
  heightOf: (line: DraftLine) => number | undefined
  autoFocus: boolean
  onChange: (change: (lines: DraftLine[]) => DraftLine[]) => void
  /** The order the lines were in when the editor opened: a slider must not make them jump */
  order: number[]
  onOrder: (order: number[]) => void
}

export function LinesEditor({ lines, heightOf, autoFocus, order, onChange, onOrder }: Props) {
  const fontNames = useFontNames()
  function add() {
    const next = [...lines, addedLine(lines)]
    onChange(() => next)
    onOrder([...order, lines.length])
  }
  function remove(index: number) {
    const next = lines.filter((_, i) => i !== index)
    onChange(() => next)
    onOrder(readingOrder(next))
  }
  return (
    <section className="flex flex-col gap-y-3">
      <div>
        <Heading level="h2">Chữ</Heading>
        <Text size="small" className="text-ui-fg-subtle">Gõ chữ mới vào từng dòng, hình bên cạnh đổi theo ngay.</Text>
      </div>
      <ul className="flex flex-col gap-y-2">
        {order.map((index, i) => (
          <LineEditor
            fontNames={fontNames}
            key={index}
            line={lines[index]}
            number={i + 1}
            height={heightOf(lines[index])}
            autoFocus={autoFocus && i === 0}
            onChange={(line) => onChange((all) => all.map((l, k) => (k === index ? line : l)))}
            onRemove={lines.length > 1 ? () => remove(index) : null}
          />
        ))}
      </ul>
      {lines.length < MAX_LINES && (
        <Button size="small" variant="secondary" className="self-start" onClick={add}><Plus /> Thêm dòng</Button>
      )}
    </section>
  )
}
