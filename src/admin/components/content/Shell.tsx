import type { ReactNode } from "react"
import { Button, Container, Heading, Skeleton, Text } from "@medusajs/ui"
import type { Editing } from "./useGroups"

type Props = { title: string; text: string; editing: Editing; actions?: ReactNode; children: ReactNode }

/** The heading, what went wrong, and the bar that saves. What is edited goes in between */
export function Shell({ title, text, editing, actions, children }: Props) {
  const { ready, error, load } = editing
  return (
    <div className="flex flex-col gap-y-3">
      <Container className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 md:px-6">
        <div className="max-w-2xl">
          <Heading level="h1">{title}</Heading>
          <Text size="small" className="text-ui-fg-subtle">{text}</Text>
        </div>
        {actions}
      </Container>
      {error && <Failed message={error} onRetry={load} />}
      {!ready && !error && [1, 2].map((n) => <Skeleton key={n} className="h-48 w-full rounded-lg" />)}
      {ready && children}
      <SaveBar {...editing} />
    </div>
  )
}

export const Failed = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <Container className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-6">
    <Text size="small" className="text-ui-fg-error">{message}</Text>
    <Button size="small" variant="secondary" onClick={onRetry}>Thử lại</Button>
  </Container>
)

export function SaveBar({ changed, saving, save, undo, note }: Pick<Editing, "changed" | "saving" | "undo"> & { save: () => void; note?: string }) {
  if (!changed) return null
  return (
    <div className="bg-ui-bg-base shadow-elevation-card-rest sticky bottom-3 z-10 flex flex-wrap items-center justify-end gap-x-3 gap-y-2 rounded-lg px-4 py-3 md:px-6">
      <Text size="small" className="text-ui-fg-subtle">{note ?? "Có thay đổi chưa lưu"}</Text>
      <Button size="small" variant="secondary" disabled={saving} onClick={undo}>Bỏ thay đổi</Button>
      <Button size="small" isLoading={saving} onClick={save}>Lưu</Button>
    </div>
  )
}

/** One card of a page */
export const Card = ({ title, text, children }: { title: string; text?: ReactNode; children: ReactNode }) => (
  <Container className="divide-y p-0">
    <div className="px-4 py-4 md:px-6">
      <Heading level="h2">{title}</Heading>
      {text && <Text size="small" className="text-ui-fg-subtle">{text}</Text>}
    </div>
    <div className="flex flex-col gap-y-4 px-4 py-4 md:px-6">{children}</div>
  </Container>
)
