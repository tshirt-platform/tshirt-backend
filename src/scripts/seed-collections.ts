import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { batchLinkProductsToCollectionWorkflow } from "@medusajs/medusa/core-flows"
import { COLLECTIONS, PRODUCTS } from "./seed-data"
import { ensureCollections } from "./seed-products"

// Creates the collections that are missing and puts our products in them.
// A product that an admin already placed in some collection stays there.
export default async function seedCollections({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const collections = await ensureCollections(container, COLLECTIONS.map((c) => c.handle))

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "collection_id"],
    filters: { handle: PRODUCTS.map((p) => p.handle) },
  })

  for (const { handle, title } of COLLECTIONS) {
    const own = PRODUCTS.filter((p) => p.collectionHandle === handle).map((p) => p.handle)
    const add = products.filter((p) => !p.collection_id && own.includes(p.handle)).map((p) => p.id)
    const id = collections.get(handle)
    if (!id || add.length === 0) continue
    await batchLinkProductsToCollectionWorkflow(container).run({ input: { id, add } })
    logger.info(`Linked ${add.length} products to collection "${title}"`)
  }

  logger.info("Finished seeding collections.")
}
