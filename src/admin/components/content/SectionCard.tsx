import { ChevronDown, ChevronRight, Trash } from "@medusajs/icons"
import { Badge, Button, Container, Switch, Text } from "@medusajs/ui"
import { SECTION_LABEL, type HomeSection } from "../../lib/home-sections"
import type { Place } from "../../lib/places"
import { MoveButtons } from "./MoveButtons"
import { SectionFields } from "./SectionFields"

type Props = {
  section: HomeSection
  at: number
  count: number
  open: boolean
  places: Place[]
  onOpen: () => void
  onMove: (by: -1 | 1) => void
  onChange: (section: HomeSection) => void
  onRemove: () => void
}

/** One section of the home page: closed it is a line in the list, open it is a form */
export function SectionCard({ section, at, count, open, places, onOpen, onMove, onChange, onRemove }: Props) {
  const { name, text } = SECTION_LABEL[section.type]
  const Arrow = open ? ChevronDown : ChevronRight
  return (
    <Container className="divide-y p-0">
      <div className="flex items-center gap-x-2 py-2 pl-2 pr-3 md:pr-4">
        <button type="button" aria-expanded={open} onClick={onOpen} className={`flex min-w-0 flex-1 items-center gap-x-2 rounded-md p-1 text-left ${section.visible ? "" : "opacity-60"}`}>
          <Arrow className="text-ui-fg-muted shrink-0" />
          <span className="min-w-0">
            <span className="flex items-center gap-x-2">
              <span className="txt-compact-small-plus">{name}</span>
              {!section.visible && <Badge size="2xsmall">Đang ẩn</Badge>}
            </span>
            <span className="text-ui-fg-subtle txt-compact-small block truncate">{section.title.replace(/\n/g, " ") || text}</span>
          </span>
        </button>
        <MoveButtons name={name} at={at} count={count} onMove={onMove} />
        <Switch size="small" aria-label={`Hiện phần ${name}`} checked={section.visible} onCheckedChange={(visible) => onChange({ ...section, visible })} />
      </div>
      {open && (
        <div className="flex flex-col gap-y-4 px-4 py-4 md:px-6">
          <Text size="small" className="text-ui-fg-subtle">{text}.</Text>
          <SectionFields section={section} places={places} onChange={onChange} />
          {section.type === "custom" && <div><Button size="small" variant="danger" onClick={onRemove}><Trash /> Xoá phần này</Button></div>}
        </div>
      )}
    </Container>
  )
}
