import { model } from "@medusajs/framework/utils"

/** A page of plain content, such as a policy. The store shows it at /trang/<slug> */
const ContentPage = model.define("content_page", {
  id: model.id({ prefix: "cpage" }).primaryKey(),
  slug: model.text().unique(),
  title: model.text(),
  /** Markdown, checked by lib/site/markdown-check before it is saved */
  body: model.text(),
  published: model.boolean().default(false),
  in_footer: model.boolean().default(true),
  rank: model.number().default(0),
  /** Empty: the title is used, and no description */
  seo_title: model.text().default(""),
  seo_description: model.text().default(""),
})

export default ContentPage
