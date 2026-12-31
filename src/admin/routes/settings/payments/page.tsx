import { useCallback, useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Container, Heading, InlineTip, Skeleton, Tabs, Text } from "@medusajs/ui"
import { AccountSection } from "../../../components/payments/AccountSection"
import { ConnectSection } from "../../../components/payments/ConnectSection"
import { MethodsSection } from "../../../components/payments/MethodsSection"
import { Transactions } from "../../../components/payments/Transactions"
import { usePaymentSettings } from "../../../components/payments/usePaymentSettings"
import { fetchTransactions } from "../../../lib/payments"

const PaymentSettingsPage = () => {
  const [params, setParams] = useSearchParams()
  const tab = params.get("tab") === "transactions" ? "transactions" : "settings"
  const [open, setOpen] = useState(0)
  const { view, draft, keys, error, saving, changed, load, refresh, change, changeKeys, save } = usePaymentSettings()
  const showOpen = useCallback((n: number) => setOpen(n), [])

  useEffect(() => {
    fetchTransactions("open", 1).then((r) => setOpen(r.open)).catch(() => undefined)
  }, [])

  return (
    <Tabs value={tab} onValueChange={(v) => setParams(v === "transactions" ? { tab: v } : {}, { replace: true })} className="flex flex-col gap-y-3">
      <Container className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-6">
        <Heading level="h1">Thanh toán</Heading>
        <Tabs.List>
          <Tabs.Trigger value="settings">Cài đặt</Tabs.Trigger>
          <Tabs.Trigger value="transactions">
            Giao dịch {open > 0 && <Badge size="2xsmall" color="orange" className="ml-1.5">{open}</Badge>}
          </Tabs.Trigger>
        </Tabs.List>
      </Container>

      <Tabs.Content value="transactions"><Transactions onOpenCount={showOpen} /></Tabs.Content>

      <Tabs.Content value="settings" className="flex flex-col gap-y-3">
        {error && (
          <Container className="flex items-center justify-between gap-x-3 px-4 py-4 md:px-6">
            <Text size="small" className="text-ui-fg-error">{error}</Text>
            <Button size="small" variant="secondary" onClick={load}>Thử lại</Button>
          </Container>
        )}
        {!view && !error && [1, 2, 3].map((n) => <Skeleton key={n} className="h-48 w-full rounded-lg" />)}
        {view && draft && (
          <>
            {view.locked && (
              <InlineTip label="Không mở được khoá đã lưu" variant="error">
                Máy chủ đã đổi khoá mã hoá nên không đọc được khoá webhook và API Token cũ. Chuyển khoản đang tạm ngừng. Hãy điền lại cả hai rồi bấm Lưu.
              </InlineTip>
            )}
            <MethodsSection view={view} draft={draft} onChange={change} />
            <AccountSection draft={draft} onChange={change} />
            <ConnectSection view={view} prefix={draft.code_prefix} keys={keys} changed={changed} onKeys={changeKeys} onRefresh={refresh} />
            {changed && (
              <div className="bg-ui-bg-base shadow-elevation-card-rest sticky bottom-3 flex items-center justify-end gap-x-3 rounded-lg px-4 py-3 md:px-6">
                <Text size="small" className="text-ui-fg-subtle">Có thay đổi chưa lưu</Text>
                <Button size="small" isLoading={saving} onClick={save}>Lưu</Button>
              </div>
            )}
          </>
        )}
      </Tabs.Content>
    </Tabs>
  )
}

export const config = defineRouteConfig({ label: "Thanh toán" })

export default PaymentSettingsPage
