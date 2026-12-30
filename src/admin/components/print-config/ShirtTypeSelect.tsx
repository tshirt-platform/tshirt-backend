import type { ShirtType } from "@tshirt-platform/shared"

const LABEL: Record<ShirtType, string> = {
  tshirt: "Áo thun",
  polo: "Polo",
  hoodie: "Hoodie",
}

type Props = {
  value: ShirtType
  onChange: (type: ShirtType) => void
}

/** The kind of garment decides how large a print may be: a placket or a pocket leaves less room */
export function ShirtTypeSelect({ value, onChange }: Props) {
  return (
    <label className="flex items-center gap-x-3 text-sm">
      <span>Loại áo</span>
      <select
        className="bg-ui-bg-field h-8 rounded-md border px-2 text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value as ShirtType)}
      >
        {(Object.keys(LABEL) as ShirtType[]).map((type) => <option key={type} value={type}>{LABEL[type]}</option>)}
      </select>
    </label>
  )
}
