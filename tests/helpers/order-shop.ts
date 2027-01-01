import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, generateJwtToken, Modules } from "@medusajs/framework/utils"
import { createOrderWorkflow } from "@medusajs/medusa/core-flows"
import orderTerms from "../../src/subscribers/order-terms.subscriber"

export const PRICE = 199_000
export const DELIVERY = 25_000

export interface Shop {
  region: string
  channel: string
  location: string
  option: string
  product: string
  variant: string
}

/** The least a Medusa needs before it can take an order and change it */
export async function seedShop(container: MedusaContainer): Promise<Shop> {
  const resolve = container.resolve.bind(container)
  const region = await resolve(Modules.REGION).createRegions({ name: "VN", currency_code: "vnd", countries: ["vn"] })
  const channel = await resolve(Modules.SALES_CHANNEL).createSalesChannels({ name: "Store" })
  const location = await resolve(Modules.STOCK_LOCATION).createStockLocations({ name: "Shop" })
  const fulfillment = resolve(Modules.FULFILLMENT)
  const profile = await fulfillment.createShippingProfiles({ name: "Default", type: "default" })
  const set = await fulfillment.createFulfillmentSets({
    name: "Set", type: "shipping", service_zones: [{ name: "VN", geo_zones: [{ type: "country", country_code: "vn" }] }],
  })
  const option = await fulfillment.createShippingOptions({
    name: "Delivery", service_zone_id: set.service_zones[0].id, shipping_profile_id: profile.id, provider_id: "manual_manual",
    price_type: "flat", type: { label: "Std", description: "Std", code: "std" }, data: {}, rules: [],
  })
  const product = await resolve(Modules.PRODUCT).createProducts({
    title: "Shirt", status: "published", options: [{ title: "Size", values: ["M"] }],
    variants: [{ title: "M", sku: "SHIRT-M", manage_inventory: false, options: { Size: "M" } }],
  })
  const prices = await resolve(Modules.PRICING).createPriceSets({ prices: [{ amount: PRICE, currency_code: "vnd" }] })

  const variant = product.variants[0].id
  await resolve(ContainerRegistrationKeys.LINK).create([
    { [Modules.PRODUCT]: { variant_id: variant }, [Modules.PRICING]: { price_set_id: prices.id } },
    { [Modules.PRODUCT]: { product_id: product.id }, [Modules.SALES_CHANNEL]: { sales_channel_id: channel.id } },
    { [Modules.PRODUCT]: { product_id: product.id }, [Modules.FULFILLMENT]: { shipping_profile_id: profile.id } },
    { [Modules.SALES_CHANNEL]: { sales_channel_id: channel.id }, [Modules.STOCK_LOCATION]: { stock_location_id: location.id } },
    { [Modules.STOCK_LOCATION]: { stock_location_id: location.id }, [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" } },
    { [Modules.STOCK_LOCATION]: { stock_location_id: location.id }, [Modules.FULFILLMENT]: { fulfillment_set_id: set.id } },
  ])
  return { region: region.id, channel: channel.id, location: location.id, option: option.id, product: product.id, variant }
}

export async function adminHeaders(container: MedusaContainer): Promise<{ headers: Record<string, string> }> {
  const user = await container.resolve(Modules.USER).createUsers({ email: "admin@example.com" })
  const identity = await container.resolve(Modules.AUTH).createAuthIdentities({
    provider_identities: [{ provider: "emailpass", entity_id: "admin@example.com" }], app_metadata: { user_id: user.id },
  })
  const { jwtSecret } = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig.http
  const token = generateJwtToken(
    { actor_id: user.id, actor_type: "user", auth_identity_id: identity.id, app_metadata: { user_id: user.id } },
    { secret: jwtSecret, expiresIn: "1d" }
  )
  return { headers: { authorization: `Bearer ${token}` } }
}

/** An order as a customer places it, with what happens right after */
export async function placeOrder(container: MedusaContainer, shop: Shop, quantity: number, codes: string[]): Promise<string> {
  const { result } = await createOrderWorkflow(container).run({
    input: {
      region_id: shop.region, currency_code: "vnd", email: "a@example.com", status: "pending", promo_codes: codes,
      sales_channel_id: shop.channel, shipping_address: { country_code: "vn", first_name: "A" },
      items: [{ title: "Shirt", product_id: shop.product, variant_id: shop.variant, quantity, unit_price: PRICE }],
      shipping_methods: [{ name: "Delivery", amount: DELIVERY, shipping_option_id: shop.option }],
    } as never,
  })
  const { id } = result as { id: string }
  await orderTerms({ event: { name: "order.placed", data: { id } }, container, pluginOptions: {} })
  return id
}
