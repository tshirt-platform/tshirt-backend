import { BigNumber, InjectTransactionManager, MedusaContext } from "@medusajs/framework/utils"
import type { Context } from "@medusajs/framework/types"
import PromotionModule from "@medusajs/medusa/promotion"
import { withTierFirst, type DiscountContext } from "../../lib/discounts/compute"
import { COUNT, tierPromotions, tiersFrom, TIER_CODES, type QuantityTiers } from "../../lib/discounts/tiers"
import { hasNoDecimals, wholeAmounts } from "../../lib/discounts/whole-amounts"

type Base = InstanceType<typeof PromotionModule.service>
type Compute = Parameters<Base["computeActions"]>
type Filters = Parameters<Base["listPromotions"]>[0]
type Shared = Context<{ flush(): Promise<void> }>

const OURS = { is_automatic: true, code: { $like: TIER_CODES } } as Filters

/**
 * Medusa's promotions, with two things added. Every way of working out a discount ends up in `computeActions`
 * (a cart, an edited order, a draft order), so what is added here holds for all of them:
 * - discounts by quantity: counted over all pieces, and taken off before any code
 * - a currency without decimals gets discounts without decimals
 */
class ShopPromotionService extends PromotionModule.service {
  async computeActions(codes: Compute[0], context: Compute[1], options?: Compute[2], shared?: Compute[3]) {
    const actions = await withTierFirst(
      codes, context as DiscountContext, async () => (await this.readQuantityTiers()).combine,
      (c, ctx) => super.computeActions(c, ctx as Compute[1], options, shared)
    )
    if (!hasNoDecimals(context.currency_code)) return actions
    const amounts = wholeAmounts(actions, context)
    return actions.flatMap((action) => {
      const amount = amounts.get(action)
      if (amount === undefined) return [action]
      return amount > 0 ? [{ ...action, amount: new BigNumber(amount) }] : []
    })
  }

  /** What a code is worth by itself, to tell a customer why it did not count beside the discount by quantity */
  async computeAlone(code: string, context: Compute[1]) {
    return super.computeActions([code], { ...context, [COUNT]: 0 } as Compute[1])
  }

  /** The promotions themselves are the setting, so what the page shows and what customers get cannot differ */
  async readQuantityTiers(): Promise<QuantityTiers> {
    return tiersFrom(await this.listPromotions(OURS, { relations: ["application_method"], take: 100 }))
  }

  @InjectTransactionManager()
  async saveQuantityTiers(settings: QuantityTiers, @MedusaContext() shared: Shared = {}): Promise<void> {
    const old = await this.listPromotions(OURS, { select: ["id"], take: 100 }, shared)
    // Orders keep the amount and the code; only the rule behind them goes
    if (old.length > 0) await this.softDeletePromotions(old.map((p) => p.id), {}, shared)
    // The same code may come back below, which the database only takes once the old one is written off
    await shared.transactionManager?.flush()
    const wanted = tierPromotions(settings)
    if (wanted.length > 0) await this.createPromotions(wanted, shared)
  }
}

export default ShopPromotionService
