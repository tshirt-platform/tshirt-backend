import { z } from "zod"
import { flag, markdown, maybeHref, picture, words } from "./fields"

/** Each of them is drawn by the store in its own way, so there is exactly one of each */
export const BUILT_IN = ["hero", "on_people", "products", "templates", "process", "prices", "questions", "closing"] as const
export type BuiltIn = (typeof BUILT_IN)[number]
export const MAX_CUSTOM = 20
export const MAX_QUESTIONS = 30
/** Each step has a 3D scene of its own, so their number is fixed */
export const STEPS = 6
/** The id of a section the shop added */
export const CUSTOM_ID = /^custom-[a-z0-9]{4,32}$/

const title = words("tiêu đề", 120, { required: true })
const note = words("dòng ghi chú", 300)
const base = { id: words("mã của phần", 40, { required: true }), visible: flag("hiện hoặc ẩn") }
const titled = { ...base, title, note }

const step = z.object({ title: words("tên bước", 30, { required: true }), text: words("lời giải thích bước", 300) })
const question = z.object({
  question: words("câu hỏi", 200, { required: true }),
  answer: words("câu trả lời", 1500, { required: true, lines: true }),
})

const sectionSchema = z.discriminatedUnion(
  "type",
  [
    z.object({
      type: z.literal("hero"), ...base,
      title: words("tiêu đề", 60, { required: true, lines: true }),
      label: words("câu mời", 80, { required: true }),
      example: words("câu mẫu in trên áo", 60, { required: true }),
      button: words("chữ trên nút", 40, { required: true }),
    }),
    z.object({ type: z.literal("on_people"), ...titled }),
    z.object({ type: z.literal("products"), ...titled }),
    z.object({ type: z.literal("templates"), ...titled }),
    z.object({ type: z.literal("process"), ...titled, steps: z.array(step).length(STEPS, `Quy trình in luôn có ${STEPS} bước.`) }),
    z.object({ type: z.literal("prices"), ...titled }),
    z.object({ type: z.literal("questions"), ...base, title, items: z.array(question).max(MAX_QUESTIONS, `Tối đa ${MAX_QUESTIONS} câu hỏi.`) }),
    z.object({ type: z.literal("closing"), ...base, title, button: words("chữ trên nút", 40, { required: true }) }),
    z.object({
      type: z.literal("custom"), ...base,
      title: words("tiêu đề", 120),
      body: markdown("nội dung", 10_000),
      image_url: picture("ảnh"),
      button_label: words("chữ trên nút", 40),
      button_href: maybeHref("nút"),
    }),
  ],
  { errorMap: (issue, ctx) => ({ message: issue.code === "invalid_union_discriminator" ? "Trang chủ có phần không rõ loại." : ctx.defaultError }) }
)
export type HomeSection = z.infer<typeof sectionSchema>
export type SectionOf<T extends HomeSection["type"]> = Extract<HomeSection, { type: T }>

function problemOf(sections: HomeSection[]): string | null {
  const ids = sections.map((s) => s.id)
  if (new Set(ids).size !== ids.length) return "Trang chủ có hai phần trùng mã."
  for (const type of BUILT_IN) {
    if (sections.filter((s) => s.type === type).length !== 1) return "Trang chủ thiếu hoặc thừa một phần có sẵn. Muốn bỏ phần nào, hãy ẩn phần đó."
  }
  const custom = sections.filter((s): s is SectionOf<"custom"> => s.type === "custom")
  if (custom.length > MAX_CUSTOM) return `Tối đa ${MAX_CUSTOM} phần tự thêm.`
  for (const s of sections) if (s.type === "custom" ? !CUSTOM_ID.test(s.id) : s.id !== s.type) return "Mã của một phần trên trang chủ không hợp lệ."
  for (const s of custom) {
    if (!s.title && !s.body && !s.image_url) return "Có một phần tự thêm còn trống. Hãy điền tiêu đề, nội dung hoặc ảnh, hoặc xoá phần đó."
    if (Boolean(s.button_label) !== Boolean(s.button_href)) return `Nút của phần “${s.title || "tự thêm"}” cần cả chữ và địa chỉ.`
  }
  return null
}

export const sectionsSchema = z
  .array(sectionSchema, { required_error: "Thiếu các phần của trang chủ." })
  .max(BUILT_IN.length + MAX_CUSTOM, `Tối đa ${MAX_CUSTOM} phần tự thêm.`)
  .superRefine((sections, ctx) => {
    const problem = problemOf(sections)
    if (problem) ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem })
  })
