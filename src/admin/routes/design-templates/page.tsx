import { useState } from "react"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Photo, Plus, Sparkles } from "@medusajs/icons"
import { Button, Container, Heading, Input, Skeleton, Text, usePrompt } from "@medusajs/ui"
import { TemplateCard } from "../../components/design-templates/TemplateCard"
import { TemplateEditor } from "../../components/design-templates/TemplateEditor"
import { useTemplates } from "../../components/design-templates/useTemplates"
import { matches, type Start } from "../../lib/template-form"
import { clothColors, type Template } from "../../lib/templates"

const GRID = "grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4"

const DesignTemplatesPage = () => {
  const { data, error, busy, reload, toggle, move, remove } = useTemplates()
  const [search, setSearch] = useState("")
  const [open, setOpen] = useState<Start | null>(null)
  const prompt = usePrompt()

  const templates = data?.templates ?? []
  const shown = search.trim() ? templates.filter((t) => matches(t, search)) : templates
  const colors = clothColors(data?.products ?? [])

  async function confirmRemove(t: Template) {
    const sure = await prompt({
      title: `Xoá mẫu “${t.name}”?`,
      description: "Khách sẽ không thấy mẫu này nữa và không khôi phục lại được. Thiết kế và đơn hàng đã làm từ mẫu vẫn giữ nguyên. Nếu chỉ muốn tạm cất đi, hãy chọn Ẩn.",
      confirmText: "Xoá mẫu",
      cancelText: "Giữ lại",
    })
    if (sure) await remove(t)
  }

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="flex flex-col gap-y-3 px-4 py-4 md:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Heading level="h1">Mẫu thiết kế</Heading>
            <Text size="small" className="text-ui-fg-subtle">Mẫu có sẵn để khách chọn rồi sửa theo ý mình. Cách nhanh nhất: nhân bản một mẫu rồi đổi chữ.</Text>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="small" variant="secondary" disabled={!data} onClick={() => setOpen({ mode: "new", kind: "text" })}><Plus /> Mẫu chữ</Button>
            <Button size="small" variant="secondary" disabled={!data} onClick={() => setOpen({ mode: "new", kind: "picture" })}><Photo /> Mẫu ảnh</Button>
          </div>
        </div>
        <div className="sm:max-w-80">
          <Input type="search" aria-label="Tìm mẫu" placeholder="Tìm theo tên hoặc chữ trong mẫu" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </Container>

      {error && (
        <Container className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-6">
          <Text size="small" className="text-ui-fg-error">{error}</Text>
          <Button size="small" variant="secondary" onClick={() => void reload()}>Thử lại</Button>
        </Container>
      )}
      {!data && !error && <div className={GRID}>{[1, 2, 3, 4].map((n) => <Skeleton key={n} className="aspect-[4/5] w-full rounded-lg" />)}</div>}
      {data && shown.length === 0 && (
        <Container className="px-6 py-12 text-center">
          <Text weight="plus">{search.trim() ? "Không tìm thấy mẫu nào" : "Chưa có mẫu nào"}</Text>
          <Text size="small" className="text-ui-fg-subtle">
            {search.trim() ? "Hãy thử tên khác." : "Cửa hàng đang giấu phần mẫu có sẵn. Hãy thêm mẫu chữ hoặc mẫu ảnh."}
          </Text>
        </Container>
      )}
      <ul className={GRID}>
        {shown.map((t, i) => (
          <TemplateCard
            key={t.id}
            template={t}
            colors={colors}
            products={data?.products ?? []}
            place={shown === templates ? { first: i === 0, last: i === templates.length - 1 } : null}
            busy={busy}
            onEdit={() => setOpen({ mode: "edit", template: t })}
            onCopy={() => setOpen({ mode: "copy", template: t })}
            onToggle={() => void toggle(t)}
            onMove={(to) => void move(t, to)}
            onRemove={() => void confirmRemove(t)}
          />
        ))}
      </ul>

      {open && data && (
        <TemplateEditor
          start={open}
          origins={data.origins}
          colors={colors}
          products={data.products}
          onClose={() => setOpen(null)}
          onSaved={() => {
            setOpen(null)
            void reload()
          }}
        />
      )}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Mẫu thiết kế", icon: Sparkles })

export default DesignTemplatesPage
