import type { ReactNode } from "react"
import { Input, Label, Text } from "@medusajs/ui"
import type { StorageField as Field } from "../../lib/storage"
import type { useStorage } from "./useStorage"

type Props = {
  store: ReturnType<typeof useStorage>
  name: Field
  label: string
  placeholder?: string
  /** How the stored key ends; it can then be left empty */
  stored?: string
  secret?: boolean
  children?: ReactNode
}

/** One value, with the problem right under it: from the form's own check or from the connection test */
export function StorageField({ store, name, label, placeholder, stored, secret, children }: Props) {
  const problem = store.errors[name] ?? (store.test?.problem?.field === name ? store.test.problem.message : undefined)
  const id = `storage-${name}`
  return (
    <div className="flex flex-col gap-y-1">
      <Label htmlFor={id} size="small" weight="plus">{label}</Label>
      <Input
        id={id}
        type={secret ? "password" : "text"}
        // Browsers offer the admin's own password for any password box that does not say "new"
        autoComplete={secret ? "new-password" : "off"}
        spellCheck={false}
        placeholder={stored ? `Đã lưu ${stored}. Để trống nếu không đổi` : placeholder}
        value={store.input?.[name] ?? ""}
        disabled={store.busy !== null}
        aria-invalid={problem !== undefined}
        aria-describedby={problem ? `${id}-problem` : undefined}
        onChange={(e) => store.change({ [name]: e.target.value })}
      />
      {problem && <Text id={`${id}-problem`} role="alert" size="small" className="text-ui-fg-error">{problem}</Text>}
      {children && <Text size="small" className="text-ui-fg-subtle">{children}</Text>}
    </div>
  )
}
