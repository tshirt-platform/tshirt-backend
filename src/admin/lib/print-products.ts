import { parsePrintConfig, type PrintConfigMeta, type PrintSetup } from "@tshirt-platform/shared"
import { call } from "./api"

export type ConfiguredProduct = { id: string; title: string; config: PrintConfigMeta & { print: PrintSetup } }

type ProductRow = { id: string; title: string; metadata: Record<string, unknown> | null }

/** Products an admin can copy from: those with a print setup of their own */
export function configured(rows: ProductRow[], exceptId: string): ConfiguredProduct[] {
  return rows.flatMap(({ id, title, metadata }) => {
    const config = parsePrintConfig(metadata?.print_config)
    return id !== exceptId && config?.print ? [{ id, title, config: { ...config, print: config.print } }] : []
  })
}

export async function listConfiguredProducts(search: string, exceptId: string): Promise<ConfiguredProduct[]> {
  const query = new URLSearchParams({ fields: "id,title,metadata", limit: "100", order: "title" })
  if (search.trim()) query.set("q", search.trim())
  const body: { products: ProductRow[] } = await (await call(`/admin/products?${query}`)).json()
  return configured(body.products, exceptId)
}
