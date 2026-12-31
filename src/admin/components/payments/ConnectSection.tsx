import { useState } from "react"
import { Button, Container, Copy, Heading, InlineTip, Input, Text, toast } from "@medusajs/ui"
import { formatDate } from "../../lib/print-board"
import { randomKey, runSync, runTest, type NewKeys, type PaymentSettingsView, type TestResult } from "../../lib/payments"
import { Field } from "./Field"
import { SepaySteps } from "./SepaySteps"

type Props = {
  view: PaymentSettingsView
  prefix: string
  keys: NewKeys
  /** Tests use what is stored, not what is on screen */
  changed: boolean
  onKeys: (part: Partial<NewKeys>) => void
  onRefresh: () => Promise<unknown>
}

const stored = (hint: string | null) => (hint ? `Đã lưu, kết thúc bằng ${hint.replace(/^•+/, "…")}` : "Chưa có")
const text = (v: unknown) => (typeof v === "string" && v !== "" ? v : null)

/** The two keys, the address SePay calls, and the ways to check that it all works */
export function ConnectSection({ view, prefix, keys, changed, onKeys, onRefresh }: Props) {
  const [busy, setBusy] = useState<"test" | "sync" | null>(null)
  const [result, setResult] = useState<TestResult | null>(null)
  const synced = text(view.sync?.ok_at)
  const syncError = text(view.sync?.error)

  async function check(what: "test" | "sync") {
    setBusy(what)
    try {
      if (what === "test") setResult(await runTest())
      else {
        const { checked, added } = await runSync()
        toast.success(added > 0 ? `Tìm thêm ${added} khoản tiền mới` : `Đã xem ${checked} giao dịch, không sót khoản nào`)
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Không kiểm tra được")
    } finally {
      await onRefresh()
      setBusy(null)
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="px-4 py-4 md:px-6">
        <Heading level="h2">Kết nối SePay</Heading>
        <Text size="small" className="text-ui-fg-subtle">SePay báo cho cửa hàng mỗi khi tài khoản có tiền vào, nhờ vậy đơn tự được ghi nhận.</Text>
      </div>
      <div className="grid gap-4 px-4 py-4 md:grid-cols-2 md:px-6">
        <div className="md:col-span-2">
          <Field id="webhook-url" label="Địa chỉ webhook">
            <div className="flex items-center gap-x-2">
              <div className="min-w-0 flex-1">
                <Input id="webhook-url" readOnly value={view.webhook_url} onFocus={(e) => e.target.select()} />
              </div>
              <Copy content={view.webhook_url} aria-label="Chép địa chỉ webhook" />
            </div>
          </Field>
        </div>
        <Field id="webhook-key" label="Khoá webhook" hint="Phải giống hệt khoá điền ở SePay. Khoá mới chỉ hiện đến khi bấm Lưu.">
          <div className="flex items-center gap-x-2">
            <div className="min-w-0 flex-1">
              <Input
                id="webhook-key" autoComplete="off" spellCheck={false}
                placeholder={stored(view.keys.webhook_key)} value={keys.webhook_key}
                onChange={(e) => onKeys({ webhook_key: e.target.value })}
              />
            </div>
            {keys.webhook_key && <Copy content={keys.webhook_key} aria-label="Chép khoá webhook" />}
            <Button type="button" size="small" variant="secondary" onClick={() => onKeys({ webhook_key: randomKey() })}>Tạo khoá</Button>
          </div>
        </Field>
        <Field id="api-token" label="API Token (nên có)" hint="Dùng để dò lại mỗi 15 phút, phòng khi SePay báo mà máy chủ không nhận được.">
          <Input
            id="api-token" autoComplete="off" spellCheck={false}
            placeholder={stored(view.keys.api_token)} value={keys.api_token}
            onChange={(e) => onKeys({ api_token: e.target.value })}
          />
        </Field>
      </div>
      <SepaySteps prefix={prefix} />
      <div className="flex flex-col gap-y-3 px-4 py-4 md:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="small" variant="secondary" disabled={changed || busy !== null} isLoading={busy === "test"} onClick={() => check("test")}>
            Gửi thử
          </Button>
          <Button
            type="button" size="small" variant="secondary" isLoading={busy === "sync"}
            disabled={changed || busy !== null || !view.keys.api_token} onClick={() => check("sync")}
          >
            Dò lại giao dịch
          </Button>
          <Text size="small" className="text-ui-fg-subtle">
            {changed ? "Bấm Lưu trước rồi mới thử được." : "Gửi thử không cần chuyển tiền thật."}
          </Text>
        </div>
        {result && <InlineTip label={result.ok ? "Được" : "Chưa được"} variant={result.ok ? "success" : "error"}>{result.message}</InlineTip>}
        <Text size="small" className="text-ui-fg-subtle">
          SePay báo gần nhất: {view.last_webhook_at ? formatDate(view.last_webhook_at) : "chưa lần nào"}
          {" · "}Dò lại gần nhất: {synced ? formatDate(synced) : "chưa lần nào"}
        </Text>
        {syncError && <Text size="small" className="text-ui-fg-error">Lần dò gần nhất bị lỗi: {syncError}</Text>}
      </div>
    </Container>
  )
}
