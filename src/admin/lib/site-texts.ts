import { overrideProblem, type CatalogText } from "../../lib/site/texts"
import { plain } from "./template-form"

export type Draft = Record<string, string>
export type TextFilter = { search: string; place: string; changedOnly: boolean }
export const ALL = "all"

/** What is in the field of a text: the shop's own wording, else the default */
export const wordingOf = (t: CatalogText, draft: Draft): string => draft[t.key] ?? t.text

/** A draft in which a text says this. The default itself is no override: it then follows the store's next version */
export function withWording(draft: Draft, t: CatalogText, text: string): Draft {
  const { [t.key]: _old, ...rest } = draft
  return text === t.text ? rest : { ...rest, [t.key]: text }
}

/** What has to be sent: new wordings, and null where the default is back */
export function changesOf(saved: Draft, draft: Draft): Record<string, string | null> {
  const keys = new Set([...Object.keys(saved), ...Object.keys(draft)])
  return Object.fromEntries([...keys].flatMap((k): [string, string | null][] => (saved[k] === draft[k] ? [] : [[k, draft[k] ?? null]])))
}

export const placesIn = (catalog: CatalogText[]): string[] => [...new Set(catalog.map((t) => t.place))]

export function matching(catalog: CatalogText[], draft: Draft, { search, place, changedOnly }: TextFilter): CatalogText[] {
  const wanted = plain(search.trim())
  return catalog.filter(
    (t) =>
      (place === ALL || t.place === place) &&
      (!changedOnly || draft[t.key] !== undefined) &&
      (!wanted || [t.text, draft[t.key] ?? "", t.key, t.hint ?? ""].some((v) => plain(v).includes(wanted)))
  )
}

/** The first wording that cannot be saved */
export function firstProblem(catalog: CatalogText[], draft: Draft): { text: CatalogText; problem: string } | null {
  for (const text of catalog) {
    const problem = draft[text.key] === undefined ? null : overrideProblem(draft[text.key], text.text)
    if (problem) return { text, problem }
  }
  return null
}

/** Wordings of texts the store no longer has. They do nothing, and are kept until someone clears them */
export const orphans = (catalog: CatalogText[], draft: Draft): string[] => Object.keys(draft).filter((k) => !catalog.some((t) => t.key === k))
