import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { STARTERS } from "../lib/design-templates/starters"
import { DESIGN_TEMPLATE_MODULE } from "../modules/design-template"
import type DesignTemplateService from "../modules/design-template/service"

/**
 * Gives a shop the templates that used to be part of the store's code. `medusa db:migrate` runs this file once per
 * database. Should it run again, templates the shop has deleted stay deleted: their rows are still there.
 */
export default async function seedDesignTemplates({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const templates: DesignTemplateService = container.resolve(DESIGN_TEMPLATE_MODULE)

  const known = await templates.listDesignTemplates({ id: STARTERS.map((s) => s.id) }, { select: ["id"], withDeleted: true })
  const missing = STARTERS.flatMap((s, rank) => (known.some((k) => k.id === s.id) ? [] : [{ ...s, rank }]))
  if (missing.length > 0) await templates.createDesignTemplates(missing)
  logger.info(`Added ${missing.length} design templates`)
}
