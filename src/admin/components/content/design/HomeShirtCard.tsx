import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { InlineTip, Label, Select, Text } from "@medusajs/ui"
import type { DesignSettings } from "../../../../lib/site/design"
import { MAX_HOME_COLORS } from "../../../../lib/site/limits"
import { listHomeShirts, type HomeShirt } from "../../../lib/home-shirts"
import { Card } from "../Shell"

type Home = Pick<DesignSettings, "product_id" | "home_colors">
const AUTO = "auto"

/** Which T-shirt the home page prints on, and how many of its colours it offers */
export function HomeShirtCard({ product_id, home_colors, onChange }: Home & { onChange: (change: Partial<Home>) => void }) {
  const [shirts, setShirts] = useState<HomeShirt[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    listHomeShirts().then(setShirts, () => setFailed(true))
  }, [])
  const lost = product_id !== null && shirts !== null && !shirts.some((s) => s.id === product_id)
  return (
    <Card title="Áo trên trang chủ" text="Chiếc áo khách gõ chữ thử ở đầu trang, và chiếc áo đứng sau các mẫu có sẵn.">
      <div className="flex flex-col gap-y-1 md:max-w-md">
        <Label htmlFor="home-shirt" size="small" weight="plus">Sản phẩm</Label>
        <Select value={product_id ?? AUTO} onValueChange={(id) => onChange({ product_id: id === AUTO ? null : id })}>
          <Select.Trigger id="home-shirt"><Select.Value /></Select.Trigger>
          <Select.Content>
            <Select.Item value={AUTO}>Tự chọn</Select.Item>
            {(shirts ?? []).map((s) => <Select.Item key={s.id} value={s.id}>{s.title}</Select.Item>)}
            {product_id !== null && !shirts?.some((s) => s.id === product_id) && <Select.Item value={product_id}>{shirts ? "Sản phẩm không còn dùng được" : "Sản phẩm đã chọn"}</Select.Item>}
          </Select.Content>
        </Select>
        <Text size="small" className="text-ui-fg-subtle">
          {failed ? "Chưa tải được danh sách sản phẩm. Hãy mở lại trang này." : "Chỉ có áo thun đang bán và đã có cấu hình in mặt trước. Tự chọn: ưu tiên áo có ảnh người mặc, rồi tới áo rẻ nhất."}
        </Text>
      </div>
      {lost && <InlineTip label="Chưa dùng được" variant="warning">Sản phẩm đã chọn đang ẩn, đã xoá hoặc chưa có cấu hình in. Trang chủ tạm dùng áo tự chọn.</InlineTip>}
      <div className="flex flex-col gap-y-1 md:max-w-md">
        <Label htmlFor="home-colors" size="small" weight="plus">Số màu vải hiện ra</Label>
        <Select value={String(home_colors)} onValueChange={(n) => onChange({ home_colors: Number(n) })}>
          <Select.Trigger id="home-colors"><Select.Value /></Select.Trigger>
          <Select.Content>{Array.from({ length: MAX_HOME_COLORS }, (_, i) => <Select.Item key={i} value={String(i + 1)}>{i + 1}</Select.Item>)}</Select.Content>
        </Select>
        <Text size="small" className="text-ui-fg-subtle">
          Lấy từ những màu đầu tiên của sản phẩm. Màu được chọn sẵn sửa ở <Link to="/content/texts" className="text-ui-fg-interactive">Chữ trên giao diện</Link>, tìm “màu vải được chọn trước”.
        </Text>
      </div>
    </Card>
  )
}
