import type { ExecArgs, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules, ProductStatus } from "@medusajs/framework/utils"
import {
  createCollectionsWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { COLLECTIONS, PRODUCTS, buildPrintConfig, buildVariants, colorsOf, sizesOf, type ProductDef } from "./seed-data"

/**
 * Handles of our products that exist or once did: one an admin deleted must not come back. One whose handle
 * was changed is known by its SKUs, which can exist only once
 */
export async function knownHandles(container: MedusaContainer): Promise<Set<string>> {
  const products = container.resolve(Modules.PRODUCT)
  const known = await products.listProducts({ handle: PRODUCTS.map((p) => p.handle) }, { select: ["id", "handle"], withDeleted: true, take: 100 })
  const skus = PRODUCTS.flatMap((p) => buildVariants(p).map((v) => v.sku))
  const variants = await products.listProductVariants({ sku: skus }, { select: ["id", "sku"], withDeleted: true, take: skus.length })
  const taken = new Set(variants.map((v) => v.sku))
  const renamed = PRODUCTS.filter((p) => buildVariants(p).some((v) => taken.has(v.sku)))
  return new Set([...known, ...renamed].map((p) => p.handle))
}

/** Ids by handle, creating the collections that are not there yet */
export async function ensureCollections(container: MedusaContainer, handles: string[]): Promise<Map<string, string>> {
  const existing = await container.resolve(Modules.PRODUCT).listProductCollections({ handle: handles })
  const missing = COLLECTIONS.filter((c) => handles.includes(c.handle) && !existing.some((e) => e.handle === c.handle))
  const { result: created } = missing.length > 0
    ? await createCollectionsWorkflow(container).run({ input: { collections: missing } })
    : { result: [] }
  return new Map([...existing, ...created].map((c) => [c.handle, c.id]))
}

async function ensureCategories(container: MedusaContainer, names: string[]): Promise<Map<string, string>> {
  const existing = await container.resolve(Modules.PRODUCT).listProductCategories({ name: names })
  const missing = [...new Set(names)].filter((n) => !existing.some((e) => e.name === n))
  const { result: created } = missing.length > 0
    ? await createProductCategoriesWorkflow(container).run({
        input: { product_categories: missing.map((name) => ({ name, is_active: true })) },
      })
    : { result: [] }
  return new Map([...existing, ...created].map((c) => [c.name, c.id]))
}

async function stock(container: MedusaContainer, products: ProductDef[], locationId: string) {
  const { data: items } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "inventory_item",
    fields: ["id"],
    filters: { sku: products.flatMap((p) => buildVariants(p).map((v) => v.sku)) },
  })
  await createInventoryLevelsWorkflow(container).run({
    input: {
      inventory_levels: items.map((item) => ({ location_id: locationId, stocked_quantity: 1000000, inventory_item_id: item.id })),
    },
  })
}

const placeholder = (title: string, side: string) => ({
  url: `https://placehold.co/800x800/f0f0f0/333?text=${encodeURIComponent(title)}+${side}`,
})

/** Creates the products that were never in this database. Existing ones are not touched */
export async function seedMissingProducts(container: MedusaContainer): Promise<number> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const known = await knownHandles(container)
  const missing = PRODUCTS.filter((p) => !known.has(p.handle))
  if (missing.length === 0) {
    logger.info("Every product exists already.")
    return 0
  }

  const [store] = await container.resolve(Modules.STORE).listStores()
  const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
  const locationId = store?.default_location_id
  if (!store?.default_sales_channel_id || !locationId || !profile) {
    throw new Error("The store has no default sales channel, stock location or shipping profile. Run the seed script on an empty database first.")
  }

  const collections = await ensureCollections(container, missing.map((p) => p.collectionHandle))
  const categories = await ensureCategories(container, missing.map((p) => p.category))
  await createProductsWorkflow(container).run({
    input: {
      products: missing.map((product) => ({
        title: product.title,
        handle: product.handle,
        description: product.description,
        metadata: { print_config: buildPrintConfig(product) },
        weight: product.weight,
        status: ProductStatus.PUBLISHED,
        shipping_profile_id: profile.id,
        category_ids: [categories.get(product.category)!],
        collection_id: collections.get(product.collectionHandle)!,
        images: [placeholder(product.title, "Front"), placeholder(product.title, "Back")],
        options: [
          { title: "Size", values: sizesOf(product) },
          { title: "Color", values: colorsOf(product) },
        ],
        variants: buildVariants(product),
        sales_channels: [{ id: store.default_sales_channel_id! }],
      })),
    },
  })
  await stock(container, missing, locationId)
  logger.info(`Added products: ${missing.map((p) => p.handle).join(", ")}.`)
  return missing.length
}

export default async function seedProducts({ container }: ExecArgs) {
  await seedMissingProducts(container)
}
