import { useMemo } from "react"
import { Link } from "react-router-dom"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { LinksCard } from "../../../components/content/LinksCard"
import { Shell } from "../../../components/content/Shell"
import { useGroups } from "../../../components/content/useGroups"
import { MAX_FOOTER, MAX_HEADER } from "../../../../lib/site/limits"
import { placesOf } from "../../../lib/places"

const GROUPS = ["menus"] as const

const MenuPage = () => {
  const { draft, change, view, ...editing } = useGroups(GROUPS)
  const places = useMemo(() => (view ? placesOf(view) : []), [view])
  return (
    <Shell title="Menu" text="Các link ở đầu và cuối trang cửa hàng. Link tới phần đang ẩn hoặc trang nháp tự được bỏ qua." editing={{ ...editing, ready: draft !== null }}>
      {draft && (
        <>
          <LinksCard title="Đầu trang" text="Nên có tối đa 5 mục để vừa một hàng." max={MAX_HEADER} links={draft.menus.header} places={places} onChange={(header) => change("menus", { header })} />
          <LinksCard title="Cuối trang" text="Các trang có bật “Hiện ở cuối trang” được thêm tự động, không cần thêm ở đây." max={MAX_FOOTER} links={draft.menus.footer} places={places} onChange={(footer) => change("menus", { footer })} />
          <p className="text-ui-fg-subtle txt-compact-small px-1">Muốn có trang mới để dẫn tới? <Link to="/content/pages" className="text-ui-fg-interactive">Mở danh sách trang</Link></p>
        </>
      )}
    </Shell>
  )
}

export const config = defineRouteConfig({ label: "Menu", rank: 5 })

export default MenuPage
