import { useMemo, useState } from "react"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Plus } from "@medusajs/icons"
import { Button, usePrompt } from "@medusajs/ui"
import { SectionCard } from "../../../components/content/SectionCard"
import { Shell } from "../../../components/content/Shell"
import { useGroups } from "../../../components/content/useGroups"
import { MAX_CUSTOM } from "../../../../lib/site/limits"
import { newSection, type HomeSection } from "../../../lib/home-sections"
import { placesOf } from "../../../lib/places"
import { moved } from "../../../lib/site"

const GROUPS = ["home"] as const

const HomeContentPage = () => {
  const { draft, change, view, ...editing } = useGroups(GROUPS)
  const [open, setOpen] = useState<string | null>(null)
  const prompt = usePrompt()
  const places = useMemo(() => (view ? placesOf(view) : []), [view])
  const sections = draft?.home.sections ?? []
  const put = (next: HomeSection[]) => change("home", { sections: next })

  function add() {
    const section = newSection()
    // Before the last one, which invites to choose a shirt and reads as the end of the page
    put([...sections.slice(0, -1), section, ...sections.slice(-1)])
    setOpen(section.id)
  }

  async function remove(section: HomeSection) {
    const sure = await prompt({
      title: `Xoá phần “${section.title || "chưa có tiêu đề"}”?`,
      description: "Nội dung của phần này mất hẳn sau khi bấm Lưu. Nếu chỉ muốn tạm cất đi, hãy tắt công tắc của phần đó.",
      confirmText: "Xoá phần này",
      cancelText: "Giữ lại",
    })
    if (sure) put(sections.filter((s) => s.id !== section.id))
  }

  return (
    <Shell
      title="Trang chủ"
      text="Các phần hiện theo đúng thứ tự dưới đây. Bấm vào một phần để sửa, dùng mũi tên để đổi chỗ, tắt công tắc để ẩn."
      editing={{ ...editing, ready: draft !== null }}
      actions={<Button size="small" variant="secondary" disabled={!draft || sections.filter((s) => s.type === "custom").length >= MAX_CUSTOM} onClick={add}><Plus /> Thêm phần</Button>}
    >
      {sections.map((s, i) => (
        <SectionCard
          key={s.id}
          section={s}
          at={i}
          count={sections.length}
          open={open === s.id}
          places={places}
          onOpen={() => setOpen(open === s.id ? null : s.id)}
          onMove={(by) => put(moved(sections, i, by))}
          onChange={(next) => put(sections.map((old) => (old.id === s.id ? next : old)))}
          onRemove={() => void remove(s)}
        />
      ))}
    </Shell>
  )
}

export const config = defineRouteConfig({ label: "Trang chủ", rank: 5 })

export default HomeContentPage
