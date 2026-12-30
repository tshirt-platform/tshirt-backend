import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import rankProductOptionValues from "../../src/migration-scripts/rank-product-option-values"

jest.setTimeout(60 * 1000)

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ getContainer }) => {
    describe("rankProductOptionValues", () => {
      it("orders unranked values and leaves ranked options alone", async () => {
        const container = getContainer()
        const products = container.resolve(Modules.PRODUCT)
        const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)

        await products.createProducts([
          {
            title: "Old",
            options: [
              { title: "Size", values: ["XL", "S", "XXL", "M", "L"] },
              { title: "Fit", values: ["Slim", "Boxy", "Regular"] },
            ],
          },
          { title: "New", options: [{ title: "Size", values: ["L", "S"] }] },
        ])
        await db.raw(
          `update product_option_value set rank = null where option_id not in
           (select option_id from product_option_value group by option_id having count(*) = 2)`
        )

        await rankProductOptionValues({ container, args: [] } as ExecArgs)

        const { rows } = await db.raw(
          `select string_agg(value, ',' order by rank) as sorted from product_option_value group by option_id`
        )
        expect(rows.map((row: { sorted: string }) => row.sorted).sort()).toEqual([
          "L,S",
          "S,M,L,XL,XXL",
          "Slim,Boxy,Regular",
        ])
      })
    })
  },
})
