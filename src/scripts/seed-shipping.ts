import type { MedusaContainer } from "@medusajs/framework/types"
import { createShippingOptionsWorkflow } from "@medusajs/medusa/core-flows"

const OPTIONS = [
  { name: "Nội thành", code: "noi-thanh", description: "Giao hàng nội thành 1-2 ngày", amount: 25000 },
  { name: "Ngoại thành", code: "ngoai-thanh", description: "Giao hàng ngoại thành 2-3 ngày", amount: 30000 },
  { name: "Liên tỉnh", code: "lien-tinh", description: "Giao hàng liên tỉnh 3-5 ngày", amount: 35000 },
]

type Target = { regionId: string; serviceZoneId: string; shippingProfileId: string }

/** The three delivery options customers choose from at checkout */
export async function seedShippingOptions(container: MedusaContainer, { regionId, serviceZoneId, shippingProfileId }: Target) {
  await createShippingOptionsWorkflow(container).run({
    input: OPTIONS.map(({ name, code, description, amount }) => ({
      name,
      price_type: "flat" as const,
      provider_id: "manual_manual",
      service_zone_id: serviceZoneId,
      shipping_profile_id: shippingProfileId,
      type: { label: name, description, code },
      prices: [
        { currency_code: "vnd", amount },
        { region_id: regionId, amount },
      ],
      rules: [
        { attribute: "enabled_in_store", value: "true", operator: "eq" as const },
        { attribute: "is_return", value: "false", operator: "eq" as const },
      ],
    })),
  })
}
