import { useEffect, useState } from "react"
import { Button, Checkbox, Drawer, Input, Label, RadioGroup, Text } from "@medusajs/ui"
import type { PrintConfigMeta } from "@tshirt-platform/shared"
import { listConfiguredProducts, type ConfiguredProduct } from "../../lib/print-products"
import { cm, methodName } from "../../lib/print-text"
import { SHIRT_TYPE_LABEL } from "../../lib/shirt-type"

type Props = { productId: string; onCopy: (title: string, from: PrintConfigMeta, withMeasurements: boolean) => void }

const SEARCH_DELAY_MS = 250

function summary({ config }: ConfiguredProduct): string {
  const { method, frames } = config.print
  const size = (f: typeof frames.front) => (f ? `${cm(f.width_mm)} × ${cm(f.height_mm)} cm` : "không in")
  return `${SHIRT_TYPE_LABEL[config.shirt_type ?? "tshirt"]}, ${methodName(method)}. Trước ${size(frames.front)}, sau ${size(frames.back)}`
}

/** Takes over another product's method, quality and frames. Only fills in the form: nothing is saved here */
export function CopyConfig({ productId, onCopy }: Props) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [products, setProducts] = useState<ConfiguredProduct[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [chosen, setChosen] = useState("")
  const [measurements, setMeasurements] = useState(false)

  useEffect(() => {
    if (!open) return
    let current = true
    const timer = setTimeout(() => {
      listConfiguredProducts(search, productId)
        .then((list) => { if (current) { setProducts(list); setError(null) } })
        .catch((e: unknown) => { if (current) setError(e instanceof Error ? e.message : "Không tải được danh sách") })
    }, search ? SEARCH_DELAY_MS : 0)
    return () => { current = false; clearTimeout(timer) }
  }, [open, search, productId])

  // Copying the size chart too is the exception, so it is asked for each time
  function toggle(next: boolean) {
    setOpen(next)
    setMeasurements(false)
  }

  const pick = products?.find((p) => p.id === chosen)

  return (
    <Drawer open={open} onOpenChange={toggle}>
      <Drawer.Trigger asChild>
        <Button size="small" variant="secondary">Chép cấu hình in từ sản phẩm khác</Button>
      </Drawer.Trigger>
      <Drawer.Content>
        <Drawer.Header translations={{ close: "Đóng" }}>
          <Drawer.Title>Chép cấu hình in</Drawer.Title>
          <Drawer.Description>Lấy kiểu in, chất lượng và khung in của sản phẩm bạn chọn. Màu vải và ảnh mockup giữ nguyên.</Drawer.Description>
        </Drawer.Header>
        <Drawer.Body className="flex flex-col gap-y-4 overflow-y-auto">
          <Input type="search" aria-label="Tìm sản phẩm" placeholder="Tìm sản phẩm…" value={search} onChange={(e) => setSearch(e.target.value)} />
          {error && <p role="alert" className="text-ui-fg-error text-sm">{error}</p>}
          {!error && products === null && <Text size="small" className="text-ui-fg-subtle">Đang tải…</Text>}
          {products?.length === 0 && (
            <Text size="small" className="text-ui-fg-subtle">
              {search ? "Không có sản phẩm nào khớp và đã đặt khung in." : "Chưa có sản phẩm nào khác đã đặt khung in."}
            </Text>
          )}
          {products && products.length > 0 && (
            <RadioGroup aria-label="Sản phẩm để chép" value={chosen} onValueChange={setChosen}>
              {products.map((p) => <RadioGroup.ChoiceBox key={p.id} value={p.id} label={p.title} description={summary(p)} />)}
            </RadioGroup>
          )}
        </Drawer.Body>
        <Drawer.Footer className="flex-col items-stretch gap-y-3 sm:flex-col">
          <div className="flex items-start gap-x-2">
            <Checkbox id="copy-measurements" checked={measurements} onCheckedChange={(v) => setMeasurements(v === true)} />
            <Label size="small" htmlFor="copy-measurements">Chép cả loại sản phẩm và bảng số đo (khi hai sản phẩm cùng một phôi)</Label>
          </div>
          <Button
            disabled={!pick}
            onClick={() => {
              if (!pick) return
              onCopy(pick.title, pick.config, measurements)
              toggle(false)
            }}
          >
            Chép vào sản phẩm này
          </Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
