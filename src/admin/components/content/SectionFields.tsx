import type { Place } from "../../lib/places"
import type { HomeSection, SectionOf } from "../../lib/home-sections"
import { TextField } from "./fields"
import { HrefField } from "./HrefField"
import { Field } from "../payments/Field"
import { MarkdownEditor } from "./MarkdownEditor"
import { PictureField } from "./PictureField"
import { QuestionsFields } from "./QuestionsFields"

type Props<S extends HomeSection = HomeSection> = { section: S; places: Place[]; onChange: (section: S) => void }

const Hero = ({ section: s, onChange }: Props<SectionOf<"hero">>) => (
  <div className="grid gap-4 md:grid-cols-2">
    <TextField label="Tiêu đề lớn" max={60} rows={2} value={s.title} onChange={(title) => onChange({ ...s, title })} hint="Xuống dòng ở đâu thì trang chủ ngắt dòng ở đó. Càng ngắn chữ càng to." />
    <TextField label="Câu mẫu in trên áo" max={60} value={s.example} onChange={(example) => onChange({ ...s, example })} hint="Khách thấy câu này trên áo khi mới mở trang." />
    <TextField label="Câu mời trên ô nhập" max={80} value={s.label} onChange={(label) => onChange({ ...s, label })} />
    <TextField label="Chữ trên nút" max={40} value={s.button} onChange={(button) => onChange({ ...s, button })} />
  </div>
)

const Process = ({ section: s, onChange }: Props<SectionOf<"process">>) => (
  <ol className="grid gap-4 md:grid-cols-2">
    {s.steps.map((step, i) => {
      const change = (part: Partial<typeof step>) => onChange({ ...s, steps: s.steps.map((old, n) => (n === i ? { ...old, ...part } : old)) })
      return (
        <li key={i} className="flex flex-col gap-y-3 rounded-lg border p-3">
          <TextField label={`Bước ${i + 1}`} max={30} value={step.title} onChange={(title) => change({ title })} />
          <TextField label="Lời giải thích" max={300} rows={3} value={step.text} onChange={(text) => change({ text })} />
        </li>
      )
    })}
  </ol>
)

const Custom = ({ section: s, places, onChange }: Props<SectionOf<"custom">>) => (
  <>
    <TextField label="Tiêu đề" max={120} value={s.title} onChange={(title) => onChange({ ...s, title })} />
    <MarkdownEditor label="Nội dung" max={10_000} rows={8} value={s.body} onChange={(body) => onChange({ ...s, body })} />
    <PictureField label="Ảnh" use="content" value={s.image_url} onChange={(image_url) => onChange({ ...s, image_url })} hint="Có thể để trống. Ảnh lớn được tự thu nhỏ." />
    <div className="grid gap-4 md:grid-cols-2">
      <Field id={`${s.id}-href`} label="Nút dẫn tới">
        <HrefField optional label="Nút dẫn tới" value={s.button_href} places={places} onChange={(button_href) => onChange({ ...s, button_href })} />
      </Field>
      <TextField label="Chữ trên nút" max={40} value={s.button_label} onChange={(button_label) => onChange({ ...s, button_label })} hint="Nút chỉ hiện khi có cả chữ và nơi dẫn tới." />
    </div>
  </>
)

/** Everything that can be written in one section of the home page */
export function SectionFields({ section: s, places, onChange }: Props) {
  if (s.type === "hero") return <Hero section={s} places={places} onChange={onChange} />
  if (s.type === "custom") return <Custom section={s} places={places} onChange={onChange} />
  return (
    <>
      <TextField label="Tiêu đề" max={120} value={s.title} onChange={(title) => onChange({ ...s, title })} />
      {"note" in s && <TextField label="Dòng ghi chú" max={300} rows={2} value={s.note} onChange={(note) => onChange({ ...s, note })} hint="Có thể để trống." />}
      {s.type === "closing" && <TextField label="Chữ trên nút" max={40} value={s.button} onChange={(button) => onChange({ ...s, button })} />}
      {s.type === "process" && <Process section={s} places={places} onChange={onChange} />}
      {s.type === "questions" && <QuestionsFields items={s.items} onChange={(items) => onChange({ ...s, items })} />}
    </>
  )
}
