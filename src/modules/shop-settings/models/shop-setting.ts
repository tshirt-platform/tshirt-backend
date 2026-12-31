import { model } from "@medusajs/framework/utils"

/** One row per group of settings the shop edits in the admin, such as "storage" or "sepay" */
const ShopSetting = model.define("shop_setting", {
  id: model.id({ prefix: "sset" }).primaryKey(),
  key: model.text().unique(),
  /** What may be shown in the admin */
  value: model.json(),
  /** Keys and tokens, encrypted. Never sent to a browser */
  secrets: model.text().nullable(),
})

export default ShopSetting
