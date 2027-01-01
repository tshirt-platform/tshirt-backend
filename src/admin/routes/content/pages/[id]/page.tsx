import { Link, useParams } from "react-router-dom"
import { ArrowLeftMini, ArrowUpRightOnBox } from "@medusajs/icons"
import { Button } from "@medusajs/ui"
import { MarkdownEditor } from "../../../../components/content/MarkdownEditor"
import { PageFields, PageSeoFields } from "../../../../components/content/PageFields"
import { Card, Shell } from "../../../../components/content/Shell"
import { usePageEditor } from "../../../../components/content/usePageEditor"
import { fillPlaceholders, PAGE_PLACEHOLDERS } from "../../../../../lib/site/placeholders"

const PageEditor = ({ id }: { id: string }) => {
  const { draft, loaded, isNew, change, ...editing } = usePageEditor(id)
  const live = loaded?.saved.published && loaded.origin ? `${loaded.origin}/trang/${loaded.saved.slug}` : null
  return (
    <div className="flex flex-col gap-y-3">
      <Link to="/content/pages" className="text-ui-fg-subtle hover:text-ui-fg-base txt-compact-small flex items-center gap-x-1 self-start"><ArrowLeftMini /> Tất cả các trang</Link>
      <Shell
        title={isNew ? "Trang mới" : loaded?.saved.title || "Trang"}
        text={isNew ? "Trang mới là bản nháp cho tới khi bạn bật “Cho khách xem”." : loaded?.saved.published ? "Khách đang xem được trang này." : loaded ? "Đang là bản nháp, khách chưa thấy." : ""}
        editing={{ ...editing, ready: draft !== null }}
        actions={live && <Button size="small" variant="secondary" asChild><a href={live} target="_blank" rel="noreferrer"><ArrowUpRightOnBox /> Xem trên cửa hàng</a></Button>}
      >
        {draft && loaded && (
          <>
            <PageFields draft={draft} isNew={isNew} origin={loaded.origin} onChange={change} />
            <Card title="Nội dung" text="Thông tin cửa hàng như {dien_thoai} tự lấy từ trang Liên hệ. Dòng nào cần thông tin chưa điền thì khách không thấy dòng đó.">
              <MarkdownEditor label="Viết ở đây" max={50_000} rows={24} value={draft.body} onChange={(body) => change({ body })} placeholders={PAGE_PLACEHOLDERS} shown={(body) => fillPlaceholders(body, loaded.facts)} />
            </Card>
            <PageSeoFields draft={draft} onChange={change} />
          </>
        )}
      </Shell>
    </div>
  )
}

/** A new page that was just saved opens under its own address, and starts afresh there */
const ContentPageRoute = () => {
  const { id = "new" } = useParams()
  return <PageEditor key={id} id={id} />
}

export default ContentPageRoute
