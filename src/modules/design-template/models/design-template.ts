import { model } from "@medusajs/framework/utils"

/** A ready-made design a customer can start from: lines of lettering to rewrite, or a picture */
const DesignTemplate = model.define("design_template", {
  id: model.id({ prefix: "dtpl" }).primaryKey(),
  name: model.text(),
  kind: model.enum(["text", "picture"]),
  /** TemplateLine[] of a lettering template */
  lines: model.json().nullable(),
  /** Storage keys (see lib/design-templates/files), not addresses: the shop may move to another bucket */
  picture_key: model.text().nullable(),
  picture_width: model.number().nullable(),
  picture_height: model.number().nullable(),
  /** A small picture. The store draws lettering itself, so for those it only serves the admin list */
  thumb_key: model.text().nullable(),
  /** Name of the cloth colour it looks best on */
  cloth: model.text(),
  rank: model.number().default(0),
  is_visible: model.boolean().default(true),
  /** Both empty: offered for every product. Otherwise for these kinds and for these products */
  product_types: model.array().default([]),
  product_ids: model.array().default([]),
})

export default DesignTemplate
