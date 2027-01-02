import { defineRouteConfig } from "@medusajs/admin-sdk"
import { FontsCard } from "../../../components/content/design/FontsCard"
import { HomeShirtCard } from "../../../components/content/design/HomeShirtCard"
import { InksCard } from "../../../components/content/design/InksCard"
import { Shell } from "../../../components/content/Shell"
import { useGroups } from "../../../components/content/useGroups"
import type { SiteGroups } from "../../../lib/site"

const GROUPS = ["design"] as const

const DesignPage = () => {
  const { draft, change, ...editing } = useGroups(GROUPS)
  const set = (part: Partial<SiteGroups["design"]>) => change("design", part)
  return (
    <Shell title="Trình thiết kế" text="Màu chữ và phông chữ khách dùng khi thiết kế, và chiếc áo trên trang chủ." editing={{ ...editing, ready: draft !== null }}>
      {draft && (
        <>
          <InksCard inks={draft.design.inks} onChange={(inks) => set({ inks })} />
          <FontsCard fonts={draft.design.fonts} default_font={draft.design.default_font} onChange={set} />
          <HomeShirtCard product_id={draft.design.product_id} home_colors={draft.design.home_colors} onChange={set} />
        </>
      )}
    </Shell>
  )
}

export const config = defineRouteConfig({ label: "Trình thiết kế", rank: 6 })

export default DesignPage
