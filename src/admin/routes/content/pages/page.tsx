import { Link } from "react-router-dom"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Plus, Trash } from "@medusajs/icons"
import { Badge, Button, Container, Heading, IconButton, Skeleton, Text, usePrompt } from "@medusajs/ui"
import { MoveButtons } from "../../../components/content/MoveButtons"
import { Failed } from "../../../components/content/Shell"
import { usePages } from "../../../components/content/usePages"
import type { PageSummary } from "../../../lib/site"

const PagesPage = () => {
  const { data, error, busy, reload, move, remove } = usePages()
  const prompt = usePrompt()

  async function confirmRemove(page: PageSummary) {
    const sure = await prompt({
      title: `Xoá trang “${page.title}”?`,
      description: "Trang và nội dung bị xoá, không khôi phục lại được. Nếu chỉ muốn khách tạm không thấy, hãy mở trang và tắt “Cho khách xem”.",
      confirmText: "Xoá trang",
      cancelText: "Giữ lại",
    })
    if (sure) await remove(page)
  }

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 md:px-6">
        <div className="max-w-2xl">
          <Heading level="h1">Trang</Heading>
          <Text size="small" className="text-ui-fg-subtle">Liên hệ, chính sách và các trang nội dung khác. Thứ tự ở đây cũng là thứ tự link ở cuối trang cửa hàng.</Text>
        </div>
        <Button size="small" variant="secondary" asChild><Link to="/content/pages/new"><Plus /> Trang mới</Link></Button>
      </Container>
      {error && <Failed message={error} onRetry={() => void reload()} />}
      {!data && !error && <Skeleton className="h-64 w-full rounded-lg" />}
      {data && (
        <Container className="p-0">
          {data.pages.length === 0 && <Text size="small" className="text-ui-fg-subtle px-6 py-10 text-center">Chưa có trang nào.</Text>}
          <ul className="divide-y">
            {data.pages.map((p, i) => (
              <li key={p.id} className="flex items-center gap-x-2 py-2 pl-4 pr-2 md:pl-6 md:pr-4">
                <Link to={`/content/pages/${p.id}`} className="hover:text-ui-fg-interactive min-w-0 flex-1 py-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="txt-compact-small-plus">{p.title}</span>
                    <Badge size="2xsmall" color={p.published ? "green" : "orange"}>{p.published ? "Khách xem được" : "Bản nháp"}</Badge>
                    {p.in_footer && p.published && <Badge size="2xsmall">Ở cuối trang</Badge>}
                  </span>
                  <span className="text-ui-fg-subtle txt-compact-small block truncate">/trang/{p.slug}</span>
                </Link>
                <MoveButtons name={p.title} at={i} count={data.pages.length} disabled={busy} onMove={(by) => void move(i, by)} />
                <IconButton size="small" variant="transparent" disabled={busy} aria-label={`Xoá trang ${p.title}`} onClick={() => void confirmRemove(p)}><Trash /></IconButton>
              </li>
            ))}
          </ul>
        </Container>
      )}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Trang", rank: 6 })

export default PagesPage
