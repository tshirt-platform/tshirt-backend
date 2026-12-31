/** Medusa's own example settings list its documentation, which is no shop */
const NOT_A_STORE = new Set(["https://docs.medusajs.com"])

/** Addresses of the store, for the preview the admin page borrows from it. Patterns in STORE_CORS are left out */
export function storeOrigins(cors: string | undefined = process.env.STORE_CORS): string[] {
  const found = (cors ?? "").split(",").flatMap((entry) => {
    const text = entry.trim()
    if (!/^https?:\/\//i.test(text) || !URL.canParse(text)) return []
    return [new URL(text).origin]
  })
  return [...new Set(found)].filter((o) => !NOT_A_STORE.has(o))
}
