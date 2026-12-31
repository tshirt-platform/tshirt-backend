import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { linkRegions } from "../lib/transfer/regions"

/** A new region, or one saved in the admin with only the providers ticked there, gets the transfer providers too */
export default async function transferRegions({ container }: SubscriberArgs<{ id: string }>) {
  await linkRegions(container).catch((e: unknown) => {
    container.resolve("logger").error(`Transfer providers not linked: ${e instanceof Error ? e.message : String(e)}`)
  })
}

export const config: SubscriberConfig = { event: ["region.created", "region.updated"], context: { subscriberId: "transfer-regions" } }
