import type { InferTypeOf } from "@medusajs/framework/types"
import { MedusaService } from "@medusajs/framework/utils"
import DesignTemplate from "./models/design-template"

export type DesignTemplateRow = InferTypeOf<typeof DesignTemplate>
export type DesignTemplateData = Omit<
  DesignTemplateRow,
  "id" | "rank" | "created_at" | "updated_at" | "deleted_at" | "raw_picture_width" | "raw_picture_height"
>

/** Far more than anyone browses. The admin page and the store both read the whole list */
export const MAX_TEMPLATES = 200

class DesignTemplateService extends MedusaService({ DesignTemplate }) {
  listInOrder(filters: { is_visible?: boolean } = {}): Promise<DesignTemplateRow[]> {
    return this.listDesignTemplates(filters, { order: { rank: "ASC", created_at: "ASC" }, take: MAX_TEMPLATES })
  }

  async find(id: string): Promise<DesignTemplateRow | null> {
    const [row] = await this.listDesignTemplates({ id }, { take: 1 })
    return row ?? null
  }

  /** Puts a new template right after another one, or first */
  async addAfter(data: DesignTemplateData, afterId: string | null): Promise<DesignTemplateRow> {
    const ids = (await this.listInOrder()).map((t) => t.id)
    // Typed as a plain object by Medusa, though a JSON column holds arrays just as well
    const row = await this.createDesignTemplates({ ...data, lines: data.lines, rank: ids.length })
    ids.splice(ids.indexOf(afterId ?? "") + 1, 0, row.id)
    await this.reorder(ids)
    return row
  }

  /** Numbers the templates in this order. Ones it does not name, such as a colleague's new one, follow after */
  async reorder(ids: string[]): Promise<void> {
    const rows = await this.listInOrder()
    const named = [...new Set(ids)].flatMap((id) => rows.find((r) => r.id === id) ?? [])
    const all = [...named, ...rows.filter((r) => !named.includes(r))]
    const moved = all.flatMap((r, rank) => (r.rank === rank ? [] : [{ id: r.id, rank }]))
    if (moved.length > 0) await this.updateDesignTemplates(moved)
  }
}

export default DesignTemplateService
