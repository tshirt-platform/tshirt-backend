import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ColorsCard } from "../../../components/content/ColorsCard"
import { TextField } from "../../../components/content/fields"
import { FontCard } from "../../../components/content/FontCard"
import { PictureField } from "../../../components/content/PictureField"
import { Card, Shell } from "../../../components/content/Shell"
import { useGroups } from "../../../components/content/useGroups"

const GROUPS = ["brand", "seo"] as const

const BrandPage = () => {
  const { draft, change, ...editing } = useGroups(GROUPS)
  return (
    <Shell title="Thương hiệu" text="Tên, logo, màu và phông chữ của trang cửa hàng." editing={{ ...editing, ready: draft !== null }}>
      {draft && (
        <>
          <Card title="Tên và logo">
            <div className="grid gap-4 md:grid-cols-2">
              <TextField label="Tên cửa hàng" max={60} value={draft.brand.name} onChange={(name) => change("brand", { name })} hint="Hiện ở đầu trang khi chưa có logo, và sau tiêu đề mỗi trang." />
              <TextField label="Câu giới thiệu ngắn" max={160} value={draft.brand.tagline} onChange={(tagline) => change("brand", { tagline })} hint="Có thể để trống." />
            </div>
            <div className="grid gap-6 md:grid-cols-2">
              <PictureField label="Logo" use="logo" value={draft.brand.logo_url} onChange={(logo_url) => change("brand", { logo_url })} background={draft.brand.colors.background} hint="Thay cho tên cửa hàng ở đầu trang. PNG nền trong suốt là đẹp nhất." />
              <PictureField label="Biểu tượng trên tab trình duyệt" use="favicon" value={draft.brand.favicon_url} onChange={(favicon_url) => change("brand", { favicon_url })} hint="Ảnh vuông, đơn giản, nhìn rõ khi rất nhỏ. Từ 192 px trở lên." />
            </div>
          </Card>
          <ColorsCard colors={draft.brand.colors} onChange={(colors) => change("brand", { colors })} />
          <FontCard value={draft.brand.heading_font} onChange={(heading_font) => change("brand", { heading_font })} />
          <Card title="Trên Google và khi chia sẻ link" text="Những gì người khác thấy trước khi bấm vào trang chủ.">
            <TextField label="Tiêu đề" max={120} value={draft.seo.title} onChange={(title) => change("seo", { title })} hint="Google thường chỉ hiện khoảng 60 ký tự đầu." />
            <TextField label="Mô tả" max={300} rows={2} value={draft.seo.description} onChange={(description) => change("seo", { description })} hint="Google thường chỉ hiện khoảng 155 ký tự đầu." />
            <PictureField label="Ảnh khi chia sẻ" use="share" value={draft.brand.share_image_url} onChange={(share_image_url) => change("brand", { share_image_url })} hint="Hiện khi gửi link qua Zalo, Facebook. Cỡ 1200 x 630 px. Chưa có thì dùng ảnh tự vẽ của trang cửa hàng." />
          </Card>
        </>
      )}
    </Shell>
  )
}

export const config = defineRouteConfig({ label: "Thương hiệu", rank: 1 })

export default BrandPage
