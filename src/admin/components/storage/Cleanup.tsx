import { useCallback, useEffect, useState } from "react"
import { Button, Container, Heading, InlineTip, Input, Label, Skeleton, Switch, Text, toast } from "@medusajs/ui"
import { countUnused, fetchCleanup, saveCleanup, sizeOf, type CleanupCount, type CleanupView } from "../../lib/cleanup"
import { formatDate } from "../../lib/print-board"

const messageOf = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback)
const MIN_DAYS = 7

const lastRun = ({ last }: CleanupView): string =>
  !last ? "Chưa chạy lần nào."
    : `Lần chạy gần nhất ${formatDate(last.at)}: ${last.designs > 0 ? `đã xóa ${last.designs} thiết kế, ${last.files} file, ${sizeOf(last.bytes)}.` : "không xóa gì."}`

/** Removes files of designs that were never ordered, and shows beforehand how many that would be */
export function Cleanup() {
  const [view, setView] = useState<CleanupView | null>(null)
  const [enabled, setEnabled] = useState(false)
  const [days, setDays] = useState("")
  const [count, setCount] = useState<CleanupCount | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<"save" | "count" | null>(null)

  const show = (v: CleanupView) => {
    setView(v)
    setEnabled(v.enabled)
    setDays(String(v.days))
    setError(null)
  }
  const load = useCallback(() => fetchCleanup().then(show).catch((e: unknown) => setError(messageOf(e, "Không tải được phần dọn file"))), [])
  useEffect(() => {
    void load()
  }, [load])

  async function run(kind: "save" | "count", action: () => Promise<void>) {
    setBusy(kind)
    setError(null)
    await action().catch((e: unknown) => setError(messageOf(e, "Không làm được, hãy thử lại")))
    setBusy(null)
  }
  const save = () => run("save", async () => {
    show(await saveCleanup(enabled, Number(days)))
    toast.success(enabled ? "Đã bật dọn file" : "Đã lưu")
  })
  const look = () => run("count", async () => {
    setCount(null)
    setCount(await countUnused(Number(days)))
  })

  if (!view) {
    return error
      ? (
        <Container className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-6">
          <Text size="small" className="text-ui-fg-error">{error}</Text>
          <Button size="small" variant="secondary" onClick={load}>Thử lại</Button>
        </Container>
      )
      : <Skeleton className="h-48 w-full rounded-lg" />
  }
  const tooFew = !(Number(days) >= MIN_DAYS)
  const changed = enabled !== view.enabled || days !== String(view.days) || view.elsewhere

  return (
    <Container className="flex flex-col gap-y-4 px-4 py-4 md:px-6">
      <div className="flex items-start justify-between gap-x-4">
        <div>
          <Heading level="h2">Dọn file thiết kế bỏ dở</Heading>
          <Label htmlFor="cleanup-on" size="small" className="text-ui-fg-subtle">
            Mỗi đêm xóa file của những thiết kế không nằm trong đơn hàng hay giỏ hàng nào. File đã xóa không lấy lại được.
          </Label>
        </div>
        <Switch id="cleanup-on" className="shrink-0" checked={enabled} onCheckedChange={setEnabled} />
      </div>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor="cleanup-days" size="small">Giữ</Label>
          <div className="w-20">
            <Input
              id="cleanup-days" inputMode="numeric" aria-describedby="cleanup-hint" aria-invalid={tooFew} value={days}
              onChange={(e) => { setDays(e.target.value.replace(/\D/g, "").slice(0, 4)); setCount(null) }}
            />
          </div>
          <Text size="small">ngày kể từ khi lưu file</Text>
        </div>
        <Text id="cleanup-hint" size="small" className={tooFew ? "text-ui-fg-error mt-1" : "text-ui-fg-subtle mt-1"}>
          Ít nhất {MIN_DAYS} ngày. Bản nháp khách lưu để sửa tiếp luôn được giữ ít nhất 90 ngày.
        </Text>
      </div>
      {view.blocked && <InlineTip label="Chưa dùng được" variant="warning">{view.blocked}</InlineTip>}
      {view.elsewhere && !view.blocked && (
        <InlineTip label="Đang không chạy" variant="warning">
          Phần này được bật ở một máy chủ có địa chỉ khác. Nếu đây đúng là máy chủ của cửa hàng, bấm Lưu để bật ở đây.
        </InlineTip>
      )}
      {count && (
        <InlineTip label="Xem trước" variant="info">
          {count.designs > 0
            ? `Sẽ xóa ${count.designs} trong ${count.total} thiết kế: ${count.files} file, ${sizeOf(count.bytes)}. Chưa xóa gì cả.`
            : `Trong kho có ${count.total} thiết kế, không có thiết kế nào cần xóa.`}
        </InlineTip>
      )}
      {error && <Text role="alert" size="small" className="text-ui-fg-error">{error}</Text>}
      <div className="flex flex-wrap items-center justify-end gap-2 border-t pt-4">
        <div className="flex-1 basis-60">
          <Text size="small" className="text-ui-fg-subtle">{lastRun(view)}</Text>
          {view.last?.problem && <Text size="small" className="text-ui-fg-error">{view.last.problem}</Text>}
        </div>
        <Button size="small" variant="secondary" disabled={busy !== null || tooFew} isLoading={busy === "count"} onClick={look}>Xem trước</Button>
        <Button size="small" disabled={busy !== null || tooFew || !changed} isLoading={busy === "save"} onClick={save}>Lưu</Button>
      </div>
    </Container>
  )
}
