import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { parsePrintConfig } from "@tshirt-platform/shared"
import { buildPrintConfig, PRODUCTS } from "./seed-data"

// Adds print_config to seeded products that were created before it existed, and the ready-made
// mockups to those that have no photos. Everything an admin has set is left alone.
export default async function backfillPrintConfig({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "metadata"],
    filters: { handle: PRODUCTS.map((p) => p.handle) },
  })

  let updated = 0
  for (const product of products) {
    const def = PRODUCTS.find((p) => p.handle === product.handle)
    const metadata = (product.metadata ?? {}) as Record<string, unknown>
    if (!def) continue
    const fresh = buildPrintConfig(def)
    const current = parsePrintConfig(metadata.print_config)
    const hasPhotos = Object.keys(current?.mockups ?? {}).length > 0
    if (metadata.print_config && (!current || hasPhotos || !fresh.mockups)) continue
    const print_config = current ? { ...current, mockups: fresh.mockups } : fresh

    await updateProductsWorkflow(container).run({
      input: {
        selector: { id: product.id },
        update: { metadata: { ...metadata, print_config } },
      },
    })
    updated += 1
  }

  logger.info(`print_config updated on ${updated} of ${products.length} products.`)
}
