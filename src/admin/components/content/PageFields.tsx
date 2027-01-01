import { Switch } from "@medusajs/ui"
import type { ContentPageData } from "../../../modules/content-page/service"
import { slugOf } from "../../lib/markdown-edit"
import { Row, TextField } from "./fields"
import { Card } from "./Shell"

type Props = { draft: ContentPageData; isNew: boolean; origin: string | null; onChange: (part: Partial<ContentPageData>) => void }

/** Name, address and where the page is linked */
export const PageFields = ({ draft, isNew, origin, onChange }: Props) => (
  <Card title="Thông tin trang">
    <div className="grid gap-4 md:grid-cols-2">
      <TextField
        label="Tiêu đề"
        max={120}
        value={draft.title}
        placeholder="Ví dụ: Hướng dẫn chọn cỡ"
        // The address follows the title until someone writes their own
        onChange={(title) => onChange({ title, ...(isNew && draft.slug === slugOf(draft.title) ? { slug: slugOf(title) } : {}) })}
      />
      <TextField
        label="Đường dẫn"
        max={80}
        value={draft.slug}
        onChange={(slug) => onChange({ slug: slug.toLowerCase().replace(/\s+/g, "-") })}
        hint={isNew ? `Địa chỉ trang: ${origin ?? ""}/trang/${draft.slug || "…"}` : "Đổi đường dẫn thì link cũ tới trang này không mở được nữa."}
      />
    </div>
    <Row title="Cho khách xem" htmlFor="page-published" text={draft.published ? "Ai có đường dẫn cũng mở được trang." : "Đang là bản nháp, khách chưa mở được."}>
      <Switch id="page-published" className="shrink-0" checked={draft.published} onCheckedChange={(published) => onChange({ published })} />
    </Row>
    <Row title="Hiện ở cuối trang" htmlFor="page-footer" text="Thêm link tới trang này ở cuối trang cửa hàng khi đã cho khách xem.">
      <Switch id="page-footer" className="shrink-0" checked={draft.in_footer} onCheckedChange={(in_footer) => onChange({ in_footer })} />
    </Row>
  </Card>
)

export const PageSeoFields = ({ draft, onChange }: Pick<Props, "draft" | "onChange">) => (
  <Card title="Trên Google" text="Có thể để trống cả hai.">
    <TextField label="Tiêu đề trên Google" max={120} value={draft.seo_title} placeholder={draft.title} onChange={(seo_title) => onChange({ seo_title })} hint="Để trống thì dùng tiêu đề của trang." />
    <TextField label="Mô tả trên Google" max={300} rows={2} value={draft.seo_description} onChange={(seo_description) => onChange({ seo_description })} />
  </Card>
)
