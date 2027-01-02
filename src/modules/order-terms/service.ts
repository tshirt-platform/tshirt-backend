import { InjectTransactionManager, MedusaContext, MedusaService } from "@medusajs/framework/utils"
import { lockByName, type Shared } from "../../lib/advisory-lock"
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

  /** True for the one caller that may give the uses of this order back */
  @InjectTransactionManager()
  async claimUses(orderId: string, @MedusaContext() shared: Shared = {}): Promise<boolean> {
    await lockByName(shared, `order-terms-${orderId}`)
    const [row] = await this.listOrderTerms({ order_id: orderId, uses_returned_at: null }, { take: 1 }, shared)
    if (row) await this.updateOrderTerms({ id: row.id, uses_returned_at: new Date() }, shared)
    return row !== undefined
  }

  /** It went wrong, so it can be tried again */
  async leaveUses(orderId: string): Promise<void> {
    await this.updateOrderTerms({ selector: { order_id: orderId }, data: { uses_returned_at: null } })
  }
}

export default OrderTermsService
