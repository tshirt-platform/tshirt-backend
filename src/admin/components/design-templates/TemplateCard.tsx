import { ArrowDownMini, ArrowUpMini, EllipsisHorizontal, Eye, EyeSlash, PencilSquare, SquareTwoStack, Trash } from "@medusajs/icons"
import { Badge, Button, DropdownMenu, IconButton, Text } from "@medusajs/ui"
import type { GarmentColor } from "@tshirt-platform/shared"
import { SHIRT_TYPE_LABEL } from "../../lib/shirt-type"
import { readingOrder } from "../../lib/template-form"
import { clothOf, thumbUrl, type ProductChoice, type Template } from "../../lib/templates"

type Props = {
  template: Template
  colors: GarmentColor[]
  products: ProductChoice[]
  /** Null while only a part of the list is on screen */
  place: { first: boolean; last: boolean } | null
  busy: boolean
  onEdit: () => void
  onCopy: () => void
  onToggle: () => void
  onMove: (to: -1 | 1 | "first") => void
  onRemove: () => void
}

function offerText({ product_types, product_ids }: Template, products: ProductChoice[]): string {
  if (product_types.length + product_ids.length === 0) return "Mọi sản phẩm"
  const titles = product_ids.flatMap((id) => products.find((p) => p.id === id)?.title ?? [])
  const names = [...product_types.map((t) => SHIRT_TYPE_LABEL[t].split(":")[0]), ...titles]
  return names.length > 0 ? `Chỉ ${names.join(", ")}` : products.length > 0 ? "Sản phẩm đã chọn không còn" : "Chỉ một số sản phẩm"
}

/** The words themselves, for lettering saved while the store could not draw it */
const Words = ({ template, dark }: { template: Template; dark: boolean }) => (
  <span className={`px-3 text-center font-medium ${dark ? "text-white" : "text-black"}`}>
    {readingOrder(template.lines ?? []).map((i) => <span key={i} className="block break-words">{template.lines?.[i].text}</span>)}
  </span>
)

export function TemplateCard({ template, colors, products, place, busy, onEdit, onCopy, onToggle, onMove, onRemove }: Props) {
  const cloth = clothOf(template.cloth, colors)
  const thumb = thumbUrl(template)
  const Toggle = template.is_visible ? EyeSlash : Eye
  return (
    <li className="bg-ui-bg-base flex flex-col gap-y-2 rounded-lg border p-2">
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Sửa mẫu ${template.name}`}
        className={`grid aspect-square w-full place-content-center overflow-hidden rounded-md ${template.is_visible ? "" : "opacity-50"}`}
        style={{ backgroundColor: cloth.hex }}
      >
        {thumb ? (
          <img src={thumb} alt="" loading="lazy" className={template.kind === "picture" ? "mx-auto aspect-square w-[72%] object-contain" : "w-full"} />
        ) : (
          <Words template={template} dark={cloth.is_dark} />
        )}
      </button>
      <div className="flex items-start justify-between gap-x-2 px-1">
        <div className="min-w-0">
          <Text size="small" weight="plus" className="truncate" title={template.name}>{template.name}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle truncate" title={offerText(template, products)}>{offerText(template, products)}</Text>
        </div>
        <Badge size="2xsmall" color={template.is_visible ? "green" : "grey"} className="shrink-0">{template.is_visible ? "Đang hiện" : "Đang ẩn"}</Badge>
      </div>
      <div className="mt-auto flex items-center gap-x-1">
        <Button size="small" variant="secondary" className="flex-1" onClick={onCopy}><SquareTwoStack /> Nhân bản</Button>
        <DropdownMenu>
          <DropdownMenu.Trigger asChild>
            <IconButton size="small" variant="transparent" disabled={busy} aria-label={`Việc khác với mẫu ${template.name}`}><EllipsisHorizontal /></IconButton>
          </DropdownMenu.Trigger>
          <DropdownMenu.Content align="end">
            <DropdownMenu.Item className="gap-x-2" onClick={onEdit}><PencilSquare /> Sửa</DropdownMenu.Item>
            <DropdownMenu.Item className="gap-x-2" onClick={onToggle}><Toggle /> {template.is_visible ? "Ẩn với khách" : "Cho khách thấy"}</DropdownMenu.Item>
            {place && (
              <>
                <DropdownMenu.Separator />
                <DropdownMenu.Item className="gap-x-2" disabled={place.first} onClick={() => onMove(-1)}><ArrowUpMini /> Đưa lên trước</DropdownMenu.Item>
                <DropdownMenu.Item className="gap-x-2" disabled={place.last} onClick={() => onMove(1)}><ArrowDownMini /> Đưa ra sau</DropdownMenu.Item>
                <DropdownMenu.Item className="gap-x-2" disabled={place.first} onClick={() => onMove("first")}><ArrowUpMini /> Đưa lên đầu</DropdownMenu.Item>
              </>
            )}
            <DropdownMenu.Separator />
            <DropdownMenu.Item className="text-ui-fg-error gap-x-2" onClick={onRemove}><Trash /> Xoá</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
      </div>
    </li>
  )
}
