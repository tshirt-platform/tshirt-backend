import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { SITE_DEFAULTS } from "../lib/site/defaults"
import { GROUP_NAMES } from "../lib/site/groups"
import { keyOf, pagesOf, settingsOf } from "../lib/site/load"
import { STARTER_PAGES } from "../lib/site/starter-pages"

/**
 * Gives a shop the words, colours and pages that used to be part of the store's code. `medusa db:migrate` runs this
 * file once per database. Should it run again, it leaves alone what the shop has saved, and deleted pages stay deleted.
 */
export default async function seedSiteContent({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const settings = settingsOf(container)
  const pages = pagesOf(container)

  for (const group of GROUP_NAMES) await settings.change(keyOf(group), (saved) => saved ?? { ...SITE_DEFAULTS[group] })

  const known = await pages.listContentPages(
    { $or: [{ id: STARTER_PAGES.map((p) => p.id) }, { slug: STARTER_PAGES.map((p) => p.slug) }] },
    { select: ["id", "slug"], withDeleted: true }
  )
  const missing = STARTER_PAGES.flatMap((p, rank) => (known.some((k) => k.id === p.id || k.slug === p.slug) ? [] : [{ ...p, rank }]))
  if (missing.length > 0) await pages.createContentPages(missing)
  logger.info(`Site content is ready, with ${missing.length} new pages`)
}
