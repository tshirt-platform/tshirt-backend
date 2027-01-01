import PromotionModule, { discoveryPath } from "@medusajs/medusa/promotion"
import ShopPromotionService from "./service"

/**
 * Medusa's own Promotion Module with our service in it. A module that is exported with a `discoveryPath` is loaded
 * from there, with its models and migrations, so the service is put on that very object. The integration test
 * (tests/modules/shop-promotion) fails when an upgrade of Medusa stops this from working.
 */
Object.assign(PromotionModule, { service: ShopPromotionService })

export { discoveryPath }
export default PromotionModule
