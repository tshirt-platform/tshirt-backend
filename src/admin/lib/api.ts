import type { DesignSide } from "@tshirt-platform/shared"
import type { Mesh } from "./mesh"
import { preparePhoto } from "./photo"

export type HintKind = "shirt" | "not_shirt" | "front"
/** One region a person drew to correct the cut-out; corners are 0..1 of the photo */
export type Hint = { kind: HintKind; points: [number, number][] }

/** A photo of someone in a plain shirt, already split into layers by the render service */
export type Mockup = {
  id: string
  name: string
  width: number
  height: number
  version: number
  /** A black shirt: used for black and navy fabric */
  dark: boolean
  /** Hair or a hand lies over the shirt */
  front: boolean
  mesh: Mesh
  /** Customers only see a mockup once a person has checked it */
  checked: boolean
  /** How much darker the print gets towards its left and right side */
  away: [number, number]
  lit: number
  hints: Hint[]
  /** False for the ready-made ones, which come without their photo */
  can_split: boolean
}

export type MockupChange = Partial<Pick<Mockup, "name" | "mesh" | "checked" | "away" | "lit">>
export type SampleArt = "design" | "grid" | "none"

/** What the render service says, in the admin's language */
const MESSAGES: [RegExp, string][] = [
  [/no shirt/i, "Không tìm thấy áo trong ảnh. Hãy chọn ảnh một người mặc áo trơn, thấy rõ thân áo."],
  [/pixels wide/i, "Ảnh nhỏ quá. Hãy dùng ảnh rộng từ 1200 px trở lên."],
  [/unreadable|empty file/i, "Không đọc được file này. Hãy dùng JPG, PNG hoặc WebP."],
  [/too long and narrow/i, "Ảnh dài hoặc hẹp quá. Hãy cắt gần người mặc áo hơn."],
  [/outlines cover/i, "Vùng khoanh đang phủ kín áo hoặc cả ảnh. Hãy khoanh nhỏ lại."],
  [/could not be split/i, "Không tách được ảnh này. Hãy bỏ vùng vừa khoanh hoặc thử ảnh khác."],
  [/too large/i, "File quá lớn (tối đa 25 MB)."],
  [/unreachable/i, "Không kết nối được máy chủ dựng ảnh (tshirt-render)."],
  [/mesh/i, "Lưới in bị gập hoặc nằm ngoài ảnh. Hãy kéo các điểm về lại trong thân áo."],
]

const translate = (detail: string) => MESSAGES.find(([pattern]) => pattern.test(detail))?.[1] ?? detail

// The dashboard is served from the same origin as the API, so the session cookie applies
export async function call(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(path, { credentials: "include", ...init })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    const detail: unknown = body?.detail ?? body?.message
    throw new Error(typeof detail === "string" ? translate(detail) : `Thao tác thất bại (${res.status})`)
  }
  return res
}

export const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
})

export async function listMockups(): Promise<Mockup[]> {
  return (await call("/admin/mockups")).json()
}

/** Splits the photo and places the print by itself; takes some ten seconds */
export async function uploadMockup(file: File, name: string, topOffsetMm: number): Promise<Mockup> {
  const form = new FormData()
  form.set("image", await preparePhoto(file), "photo.jpg")
  form.set("name", name)
  form.set("top_offset_mm", String(topOffsetMm))
  return (await call("/admin/mockups", { method: "POST", body: form })).json()
}

export async function changeMockup(id: string, change: MockupChange): Promise<Mockup> {
  return (await call(`/admin/mockups/${id}`, json("PATCH", change))).json()
}

export async function saveHints(id: string, hints: Hint[]): Promise<Mockup> {
  return (await call(`/admin/mockups/${id}/hints`, json("PUT", { hints }))).json()
}

export type CheckLevel = "good" | "weak" | "bad"
export type PhotoCheck = { code: string; level: CheckLevel; value: number }

/** Measures whether a print can look real on this photo */
export async function checkMockup(id: string): Promise<PhotoCheck[]> {
  return (await call(`/admin/mockups/${id}/checks`)).json()
}

export const photoUrl = (m: Mockup) => `/admin/mockups/${m.id}/files/photo?v=${m.version}`
export const sampleUrl = (m: Mockup, hex: string, art: SampleArt, width: number) =>
  `/admin/mockups/${m.id}/sample?hex=${encodeURIComponent(hex)}&art=${art}&width=${width}&v=${m.version}`

export async function saveProductPrintConfig(productId: string, metadata: Record<string, unknown>): Promise<void> {
  await call(`/admin/products/${productId}`, json("POST", { metadata }))
}

export const SIDE_LABEL: Record<DesignSide, string> = { front: "Mặt trước", back: "Mặt sau" }
