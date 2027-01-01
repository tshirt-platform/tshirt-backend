import { shopSettings, type Scope } from "./transfer/deps"

/**
 * The shop's name, looks and contact for everything the backend writes itself, such as emails. This is the only
 * place that knows where they are kept: the groups the "Nội dung" pages of the admin save. What is missing there
 * is answered with what the site has always said.
 */
export interface ShopBrand {
  name: string
  /** A path on the store, or a full address */
  logo_url: string | null
  /** #rrggbb */
  colors: { ink: string; accent: string; background: string }
  contact: { phone: string; email: string; zalo: string; address: string }
}

export const DEFAULT_BRAND: ShopBrand = {
  name: "TShirt Studio",
  logo_url: null,
  colors: { ink: "#0a2a22", accent: "#ff5fa8", background: "#f4f6f5" },
  contact: { phone: "", email: "", zalo: "", address: "" },
}

const record = (v: unknown): Record<string, unknown> => (typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {})

/** The fields of `fallback`, each with the text stored for it where there is one */
const texts = <T extends Record<string, string>>(fallback: T, stored: unknown): T =>
  Object.fromEntries(Object.entries(fallback).map(([k, v]) => {
    const own = record(stored)[k]
    return [k, typeof own === "string" && own.trim() !== "" ? own.trim() : v]
  })) as T

export function readBrand(brand: unknown, contact: unknown): ShopBrand {
  const stored = record(brand)
  return {
    ...texts({ name: DEFAULT_BRAND.name }, stored),
    logo_url: typeof stored.logo_url === "string" && stored.logo_url !== "" ? stored.logo_url : null,
    colors: texts(DEFAULT_BRAND.colors, stored.colors),
    contact: texts(DEFAULT_BRAND.contact, contact),
  }
}

export async function loadBrand(scope: Scope): Promise<ShopBrand> {
  const store = shopSettings(scope)
  const [brand, contact] = await Promise.all([store.describe("site_brand"), store.describe("site_contact")])
  return readBrand(brand?.value, contact?.value)
}
