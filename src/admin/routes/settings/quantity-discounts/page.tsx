import { Link } from "react-router-dom"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, Label, Skeleton, Switch, Text } from "@medusajs/ui"
import { TiersSection } from "../../../components/quantity-discounts/TiersSection"
import { useQuantityDiscounts } from "../../../components/quantity-discounts/useQuantityDiscounts"

const QuantityDiscountsPage = () => {
  const { draft, error, saving, changed, load, change, save } = useQuantityDiscounts()
  return (
    <div className="flex flex-col gap-y-3">
      <Container className="flex items-start justify-between gap-x-4 px-4 py-4 md:px-6">
        <div>
          <Heading level="h1">Giảm theo số lượng</Heading>
          <Label htmlFor="tiers-enabled" size="small" className="text-ui-fg-subtle">
            Mua nhiều thì giảm thêm. Khách thấy các mức ở trang sản phẩm, trang xem trước và giỏ hàng. Phí giao hàng không được giảm.
          </Label>
        </div>
        {draft && <Switch className="shrink-0" id="tiers-enabled" checked={draft.enabled} onCheckedChange={(enabled) => change({ enabled })} />}
      </Container>

      {error && (
        <Container className="flex items-center justify-between gap-x-3 px-4 py-4 md:px-6">
          <Text size="small" className="text-ui-fg-error">{error}</Text>
          <Button size="small" variant="secondary" onClick={load}>Thử lại</Button>
        </Container>
      )}
      {!draft && !error && <Skeleton className="h-48 w-full rounded-lg" />}
      {draft && (
        <>
          <TiersSection tiers={draft.tiers} onChange={(tiers) => change({ tiers })} />
          {draft.tiers.length > 0 && (
            <Container className="flex items-start justify-between gap-x-4 px-4 py-4 md:px-6">
              <div>
                <Label htmlFor="tiers-combine" size="small" weight="plus">Dùng cùng mã giảm giá</Label>
                <Text size="small" className="text-ui-fg-subtle">
                  {draft.combine
                    ? "Giảm theo số lượng trước, rồi mã giảm giá tính trên số tiền còn lại."
                    : "Chỉ tính một bên: bên nào giảm được nhiều tiền hơn cho khách."}
                </Text>
              </div>
              <Switch className="shrink-0" id="tiers-combine" checked={draft.combine} onCheckedChange={(combine) => change({ combine })} />
            </Container>
          )}
          <Text size="small" className="text-ui-fg-subtle px-4 md:px-6">
            Mã giảm giá cho khách tự nhập thì tạo ở mục <Link to="/promotions" className="text-ui-fg-interactive">Promotions</Link>.
            Các mức ở đây cũng hiện trong mục đó với tên GIAM-TU-…-AO, nhưng chỉ nên sửa ở trang này.
          </Text>
          {changed && (
            <div className="bg-ui-bg-base shadow-elevation-card-rest sticky bottom-3 flex items-center justify-end gap-x-3 rounded-lg px-4 py-3 md:px-6">
              <Text size="small" className="text-ui-fg-subtle">Có thay đổi chưa lưu</Text>
              <Button size="small" isLoading={saving} onClick={save}>Lưu</Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Giảm theo số lượng" })

export default QuantityDiscountsPage
