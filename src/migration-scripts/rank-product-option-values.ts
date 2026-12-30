import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { COLORS, SIZES } from "../scripts/seed-data"

/**
 * Medusa 2.25 sorts option values by `rank`, but leaves it empty on values created before the upgrade. Those tie on
 * `created_at` and fall back to their random ids, so sizes and colours show up shuffled.
 *
 * Known sizes and colours get their catalogue order. Anything else follows in the order it is stored, which is what
 * 2.13 returned. Options that already have a rank are left alone. `medusa db:migrate` runs this file once.
 */
export default async function rankProductOptionValues({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)

  const { rowCount } = await db.raw(
    `update product_option_value as v
     set rank = ranked.position
     from (
       select id, row_number() over (
         partition by option_id
         order by array_position(?::text[], value) nulls last, ctid
       ) - 1 as position
       from product_option_value
       where deleted_at is null
         and option_id not in (
           select option_id from product_option_value where rank is not null and option_id is not null
         )
     ) as ranked
     where v.id = ranked.id`,
    [[...SIZES, ...COLORS]]
  )

  logger.info(`Ranked ${rowCount} product option values`)
}
