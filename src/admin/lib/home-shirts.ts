import { parsePrintConfig, printableSides, toGarmentMeasurements } from "@tshirt-platform/shared"
import { call } from "./api"

export type HomeShirt = { id: string; title: string }
type ProductRow = HomeShirt & { metadata: Record<string, unknown> | null }

/** What the home page can print on, as `showpiece` in tshirt-store decides it: its scene is a T-shirt with a chest print */
export const homeShirts = (rows: ProductRow[]): HomeShirt[] =>
  rows.flatMap(({ id, title, metadata }) => {
    const config = parsePrintConfig(metadata?.print_config)
    return config?.shirt_type === "tshirt" && printableSides(toGarmentMeasurements(config)).includes("front") ? [{ id, title }] : []
  })

const PAGE = 100

export async function listHomeShirts(): Promise<HomeShirt[]> {
  const found: HomeShirt[] = []
  for (let offset = 0; ; offset += PAGE) {
    const query = new URLSearchParams({ fields: "id,title,metadata", "status[]": "published", order: "title", limit: String(PAGE), offset: String(offset) })
    const body: { products: ProductRow[]; count: number } = await (await call(`/admin/products?${query}`)).json()
    found.push(...homeShirts(body.products))
    if (body.products.length < PAGE || offset + PAGE >= body.count) return found
  }
}
