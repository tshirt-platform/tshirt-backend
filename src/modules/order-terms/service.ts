import { MedusaService } from "@medusajs/framework/utils"
import { parseTerms, type Terms } from "../../lib/discounts/terms"
import OrderTerms from "./models/order-terms"

class OrderTermsService extends MedusaService({ OrderTerms }) {
  async find(orderId: string): Promise<Terms | null> {
    const [row] = await this.listOrderTerms({ order_id: orderId }, { take: 1 })
    return row ? parseTerms(row.terms) : null
  }

  /** The first to write wins, so a repeated event cannot put today's discounts in place of those of the day */
  async keep(orderId: string, terms: Terms): Promise<Terms> {
    const known = await this.find(orderId)
    if (known) return known
    try {
      await this.createOrderTerms({ order_id: orderId, terms: terms as unknown as Record<string, unknown> })
      return terms
    } catch (error) {
      const other = await this.find(orderId)
      if (other) return other
      throw error
    }
  }
}

export default OrderTermsService
