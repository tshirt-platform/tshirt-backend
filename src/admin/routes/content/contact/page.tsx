import { defineRouteConfig } from "@medusajs/admin-sdk"
import { TextField } from "../../../components/content/fields"
import { Card, Shell } from "../../../components/content/Shell"
import { useGroups } from "../../../components/content/useGroups"
import type { SiteGroups } from "../../../lib/site"

const GROUPS = ["contact"] as const
type Key = keyof SiteGroups["contact"]
type Line = { key: Key; label: string; max: number; placeholder?: string; type?: "tel" | "email" | "url"; hint?: string }

const WAYS: Line[] = [
  { key: "phone", label: "Điện thoại", max: 24, type: "tel", placeholder: "0901 234 567" },
  { key: "email", label: "Email", max: 120, type: "email", placeholder: "lienhe@cuahang.vn" },
  { key: "zalo", label: "Zalo", max: 200, placeholder: "0901 234 567", hint: "Số điện thoại hoặc link https://zalo.me/…" },
  { key: "hours", label: "Giờ làm việc", max: 200, placeholder: "8:00 đến 18:00, thứ Hai đến thứ Bảy" },
  { key: "address", label: "Địa chỉ", max: 300 },
]
const SOCIAL: Line[] = [
  { key: "facebook", label: "Facebook", max: 300, type: "url", placeholder: "https://facebook.com/cuahang" },
  { key: "instagram", label: "Instagram", max: 300, type: "url", placeholder: "https://instagram.com/cuahang" },
  { key: "tiktok", label: "TikTok", max: 300, type: "url", placeholder: "https://tiktok.com/@cuahang" },
]
const BUSINESS: Line[] = [
  { key: "company", label: "Tên công ty hoặc hộ kinh doanh", max: 200 },
  { key: "tax_code", label: "Mã số thuế", max: 20 },
]

/** People paste "facebook.com/shop"; the address needs its beginning */
const whole = (type: Line["type"], value: string) => (type === "url" && /^(www\.)?[\w-]+\.[a-z]{2,}\//i.test(value.trim()) ? `https://${value.trim()}` : value)

const ContactPage = () => {
  const { draft, change, ...editing } = useGroups(GROUPS)
  const lines = (list: Line[]) =>
    draft && (
      <div className="grid gap-4 md:grid-cols-2">
        {list.map(({ key, type, ...line }) => <TextField key={key} {...line} type={type} value={draft.contact[key]} onChange={(v) => change("contact", { [key]: whole(type, v) })} />)}
      </div>
    )
  return (
    <Shell title="Liên hệ" text="Hiện ở cuối trang cửa hàng, trang Liên hệ và trong các trang chính sách. Ô nào trống thì không hiện." editing={{ ...editing, ready: draft !== null }}>
      <Card title="Cách liên hệ">{lines(WAYS)}</Card>
      <Card title="Mạng xã hội">{lines(SOCIAL)}</Card>
      <Card title="Thông tin kinh doanh">{lines(BUSINESS)}</Card>
    </Shell>
  )
}

export const config = defineRouteConfig({ label: "Liên hệ", rank: 4 })

export default ContactPage
