import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowUpRightOnBox, BookOpen, ChevronRight } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Text } from "@medusajs/ui"
import { Failed } from "../../components/content/Shell"
import { STATES } from "../../lib/announcement"
import { announcementState } from "../../../lib/site/announcement"
import { fetchSite, problemText, type SiteView } from "../../lib/site"

type Part = { to: string; name: string; text: string; state: (v: SiteView) => { text: string; todo?: boolean } | null }

const PARTS: Part[] = [
  { to: "brand", name: "Thương hiệu", text: "Tên, logo, màu, phông tiêu đề, cách hiện trên Google", state: ({ groups: g }) => (g.brand.logo_url ? null : { text: "Chưa có logo", todo: true }) },
  { to: "status", name: "Mở bán, giao hàng", text: "Nhận đơn hay tạm nghỉ, bao lâu thì giao", state: ({ groups: g }) => (g.status.open ? { text: "Đang nhận đơn" } : { text: "Đang ngừng nhận đơn", todo: true }) },
  { to: "announcement", name: "Băng báo", text: "Dòng chữ trên đầu mọi trang, cho khuyến mãi hoặc thông báo", state: ({ groups: g }) => ({ text: STATES[announcementState(g.announcement)].text }) },
  { to: "contact", name: "Liên hệ", text: "Điện thoại, Zalo, mạng xã hội, địa chỉ, mã số thuế", state: ({ groups: { contact: c } }) => (c.phone || c.email || c.zalo ? null : { text: "Chưa điền", todo: true }) },
  { to: "menu", name: "Menu", text: "Link ở đầu và cuối trang", state: () => null },
  { to: "home", name: "Trang chủ", text: "Đổi chữ, đổi thứ tự, ẩn hoặc thêm phần", state: ({ groups: g }) => ({ text: `${g.home.sections.filter((s) => s.visible).length} phần đang hiện` }) },
  { to: "design", name: "Trình thiết kế", text: "Màu chữ in, phông chữ, áo trên trang chủ", state: ({ groups: { design: d } }) => ({ text: `${d.inks.length} màu, ${d.fonts.filter((f) => f.on).length} phông` }) },
  {
    to: "pages", name: "Trang", text: "Liên hệ, chính sách và các trang khác",
    state: ({ pages }) => {
      const drafts = pages.filter((p) => !p.published).length
      return drafts > 0 ? { text: `${drafts} bản nháp`, todo: true } : { text: `${pages.length} trang` }
    },
  },
  { to: "texts", name: "Chữ trên giao diện", text: "Chữ trên nút, thông báo và hướng dẫn", state: ({ texts }) => (Object.keys(texts).length > 0 ? { text: `Đã đổi ${Object.keys(texts).length} chữ` } : null) },
]

/** Everything the shop can change about its site, and what is still to be done */
const ContentOverview = () => {
  const [view, setView] = useState<SiteView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = () => {
    setError(null)
    fetchSite().then(setView, (e: unknown) => setError(problemText(e, "Không tải được nội dung.")))
  }
  useEffect(load, [])
  return (
    <div className="flex flex-col gap-y-3">
      <Container className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 md:px-6">
        <div className="max-w-2xl">
          <Heading level="h1">Nội dung</Heading>
          <Text size="small" className="text-ui-fg-subtle">Mọi chữ, màu và trang mà khách thấy trên trang cửa hàng. Lưu xong, khách thấy trong khoảng 1 phút.</Text>
        </div>
        {view?.store_origin && <Button size="small" variant="secondary" asChild><a href={view.store_origin} target="_blank" rel="noreferrer"><ArrowUpRightOnBox /> Mở trang cửa hàng</a></Button>}
      </Container>
      {error && <Failed message={error} onRetry={load} />}
      <Container className="p-0">
        <ul className="divide-y">
          {PARTS.map(({ to, name, text, state }) => {
            const now = view && state(view)
            return (
              <li key={to}>
                <Link to={`/content/${to}`} className="hover:bg-ui-bg-base-hover flex items-center gap-x-3 px-4 py-3 md:px-6">
                  <span className="min-w-0 flex-1">
                    <span className="txt-compact-small-plus block">{name}</span>
                    <span className="text-ui-fg-subtle txt-compact-small block">{text}</span>
                  </span>
                  {now && <Badge size="2xsmall" color={now.todo ? "orange" : "grey"} className="shrink-0">{now.text}</Badge>}
                  <ChevronRight className="text-ui-fg-muted shrink-0" />
                </Link>
              </li>
            )
          })}
        </ul>
      </Container>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Nội dung", icon: BookOpen })

export default ContentOverview
