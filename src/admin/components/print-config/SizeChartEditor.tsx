import { Button, Input, Label } from "@medusajs/ui"
import { panelRow, type SizeChartRow } from "@tshirt-platform/shared"

type Props = {
  /** A bag or panel: a width and a height, and no collar */
  flat: boolean
  rows: SizeChartRow[]
  neckFront: number
  neckBack: number
  onRows: (rows: SizeChartRow[]) => void
  onNeck: (front: number, back: number) => void
}

type Column = { label: string; get: (r: SizeChartRow) => number; set: (r: SizeChartRow, v: number) => SizeChartRow }

const SHIRT_COLUMNS: Column[] = [
  { label: "Vai (cm)", get: (r) => r.shoulder, set: (r, shoulder) => ({ ...r, shoulder }) },
  { label: "Vòng ngực (cm)", get: (r) => r.chest, set: (r, chest) => ({ ...r, chest }) },
  { label: "Dài (cm)", get: (r) => r.length, set: (r, length) => ({ ...r, length }) },
]
const PANEL_COLUMNS: Column[] = [
  { label: "Rộng (cm)", get: (r) => r.chest / 2, set: (r, width) => ({ ...r, ...panelRow(r.size, width, r.length) }) },
  { label: "Cao (cm)", get: (r) => r.length, set: (r, height) => ({ ...r, ...panelRow(r.size, r.chest / 2, height) }) },
]

function num(v: string): number {
  const n = parseFloat(v)
  return Number.isFinite(n) ? n : 0
}

export function SizeChartEditor({ flat, rows, neckFront, neckBack, onRows, onNeck }: Props) {
  const columns = flat ? PANEL_COLUMNS : SHIRT_COLUMNS
  const headers = ["Size", ...columns.map((c) => c.label), ...(flat ? [] : ["Phù hợp"]), ""]
  const update = (i: number, change: (r: SizeChartRow) => SizeChartRow) => onRows(rows.map((r, j) => (j === i ? change(r) : r)))

  return (
    <div className="flex flex-col gap-y-3">
      <div className="-m-1 overflow-x-auto p-1">
        <table className={`w-full text-left text-sm ${flat ? "max-w-xl" : "min-w-[540px]"}`}>
          <thead>
            <tr className="text-ui-fg-subtle">
              {headers.map((h) => <th key={h} className="pb-2 pr-2 font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                <td className="p-0.5 pb-2 pr-2">
                  <Input size="small" aria-label="Tên size" value={row.size} onChange={(e) => update(i, (r) => ({ ...r, size: e.target.value }))} />
                </td>
                {columns.map((c) => (
                  <td key={c.label} className="p-0.5 pb-2 pr-2">
                    <Input
                      size="small"
                      type="number"
                      aria-label={`${c.label}, ${row.size}`}
                      value={c.get(row)}
                      onChange={(e) => update(i, (r) => c.set(r, num(e.target.value)))}
                    />
                  </td>
                ))}
                {!flat && (
                  <td className="p-0.5 pb-2 pr-2">
                    <Input size="small" aria-label={`Phù hợp, ${row.size}`} value={row.fit ?? ""} onChange={(e) => update(i, (r) => ({ ...r, fit: e.target.value }))} />
                  </td>
                )}
                <td className="p-0.5 pb-2">
                  <Button size="small" variant="secondary" disabled={rows.length <= 1} onClick={() => onRows(rows.filter((_, j) => j !== i))}>
                    Xoá
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <Button size="small" variant="secondary" onClick={() => onRows([...rows, { size: "", shoulder: 0, chest: 0, length: 0 }])}>
          Thêm size
        </Button>
      </div>

      {!flat && (
        <div className="grid max-w-md grid-cols-2 gap-4">
          <div className="flex flex-col gap-y-1">
            <Label size="small" htmlFor="neck-front">Độ sâu cổ trước (cm)</Label>
            <Input id="neck-front" size="small" type="number" value={neckFront} onChange={(e) => onNeck(num(e.target.value), neckBack)} />
          </div>
          <div className="flex flex-col gap-y-1">
            <Label size="small" htmlFor="neck-back">Độ sâu cổ sau (cm)</Label>
            <Input id="neck-back" size="small" type="number" value={neckBack} onChange={(e) => onNeck(neckFront, num(e.target.value))} />
          </div>
        </div>
      )}
    </div>
  )
}
