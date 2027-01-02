import { BigNumber, InjectTransactionManager, MedusaContext } from "@medusajs/framework/utils"
import PromotionModule from "@medusajs/medusa/promotion"
import { lockByName, type Shared } from "../../lib/advisory-lock"
import { withTierFirst, type DiscountContext } from "../../lib/discounts/compute"
import { codesOf, type Terms } from "../../lib/discounts/terms"
import { countGoods, GOODS, minimumOf } from "../../lib/discounts/minimum"
import { COUNT, tierChange, tierPromotions, tiersFrom, isTierCode, TIER_CODES, type QuantityTiers } from "../../lib/discounts/tiers"
import { hasNoDecimals, wholeAmounts } from "../../lib/discounts/whole-amounts"

type Base = InstanceType<typeof PromotionModule.service>
type Compute = Parameters<Base["computeActions"]>
type Actions = Awaited<ReturnType<Base["computeActions"]>>
type Filters = Parameters<Base["listPromotions"]>[0]
type Update = Extract<Parameters<Base["updatePromotions"]>[0], unknown[]>[number]

const OURS = { is_automatic: true, code: { $like: TIER_CODES } } as Filters

const LOCK = "quantity-tiers"

/**
 * Medusa's promotions, with two things added to `computeActions`, which carts and draft orders go through:
 * - discounts by quantity: counted over all pieces, and taken off before any code
 * - a currency without decimals gets discounts without decimals
 * Medusa does not call it for an edited order, so `computePlaced` is there for those (lib/discounts/reprice.ts).
 */
class ShopPromotionService extends PromotionModule.service {
  async computeActions(codes: Compute[0], context: Compute[1], options?: Compute[2], shared?: Compute[3]) {
    const actions = await withTierFirst(
      codes, context as DiscountContext, async () => (await this.readQuantityTiers()).combine,
      (c, ctx) => super.computeActions(c, ctx as Compute[1], options, shared)
    )
    return this.inWhole(actions, context)
  }

  /** The same, by the discounts an order was placed with in place of today's. Counts nothing as used */
  async computePlaced(terms: Terms, context: Compute[1], atLeast = 0) {
    // Medusa reads promotions in this one place, and leaves out those that expired or were switched off
    const then: Base = Object.create(this, { listActivePromotions_: { value: async () => structuredClone(terms.promotions) } })
    const options = { prevent_auto_promotions: true, skip_usage_limit_checks: true }
    const actions = await withTierFirst<Actions[number]>(
      codesOf(terms), context as DiscountContext, async () => terms.combine,
      (c, ctx) => super.computeActions.call(then, c, ctx as Compute[1], options), atLeast
    )
    return this.inWhole(actions, context)
  }

  /** Medusa only gives uses of promotions back that are on and within their dates; a paused one has to get them too */
  async giveBack(uses: { id: string; code: string; amount: number }[], customer: Parameters<Base["revertUsage"]>[1]): Promise<void> {
    const ids = uses.map((u) => u.id)
    const any: Base = Object.create(this, {
      listActivePromotions_: { value: (_: unknown, config: object, shared: Shared) => this.promotionService_.list({ id: ids }, config, shared) },
    })
    await super.revertUsage.call(any, uses as unknown as Parameters<Base["revertUsage"]>[0], customer)
  }

  private inWhole(actions: Actions, context: Compute[1]) {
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
    return super.computeActions([code], { ...context, ...countGoods(context.items), [COUNT]: 0 } as Compute[1])
  }

  /** Medusa's dashboard neither shows nor touches this rule, so the widget on a promotion edits it through here */
  async readMinimum(id: string): Promise<{ minimum: number | null } | null> {
    const [found] = await this.listPromotions({ id: [id] }, { relations: ["rules", "rules.values"], take: 1 })
    return found ? { minimum: isTierCode(found.code) && found.is_automatic ? null : minimumOf(found.rules) } : null
  }

  @InjectTransactionManager()
  async saveMinimum(id: string, minimum: number, @MedusaContext() shared: Shared = {}): Promise<void> {
    await lockByName(shared, `promotion-minimum-${id}`)
    const [found] = await this.listPromotions({ id: [id] }, { relations: ["rules", "rules.values"], take: 1 }, shared)
    const old = (found?.rules ?? []).filter((r) => r.attribute === GOODS).map((r) => r.id)
    if (old.length > 0) await this.removePromotionRules(id, old, shared)
    if (minimum > 0) await this.addPromotionRules(id, [{ attribute: GOODS, operator: "gte", values: [String(minimum)] }], shared)
  }

  /** The promotions themselves are the setting, so what the page shows and what customers get cannot differ */
  async readQuantityTiers(): Promise<QuantityTiers> {
    return tiersFrom(await this.listPromotions(OURS, { relations: ["application_method"], take: 100 }))
  }

  /** A row that stays keeps its promotion, which carts and orders point at; saving the same again writes nothing */
  @InjectTransactionManager()
  async saveQuantityTiers(settings: QuantityTiers, @MedusaContext() shared: Shared = {}): Promise<void> {
    await lockByName(shared, LOCK)
    const old = await this.listPromotions(OURS, { relations: ["application_method", "rules", "rules.values"], take: 100 }, shared)
    const wanted = tierPromotions(settings)
    const extra = old.filter((p) => !wanted.some((w) => w.code === p.code))
    if (extra.length > 0) await this.softDeletePromotions(extra.map((p) => p.id), {}, shared)

    for (const tier of wanted) {
      const stored = old.find((p) => p.code === tier.code)
      const change = stored && tierChange(stored, tier)
      if (!stored) await this.createPromotions([tier], shared)
      if (!stored || !change) continue
      const { status, metadata, application_method } = tier
      await this.updatePromotions([{ id: stored.id, status, metadata: metadata ?? {}, application_method: { value: application_method.value } } as Update], shared)
      if (!change.rules) continue
      await this.removePromotionRules(stored.id, (stored.rules ?? []).map((r) => r.id), shared)
      await this.addPromotionRules(stored.id, tier.rules ?? [], shared)
    }
  }
}

export default ShopPromotionService
