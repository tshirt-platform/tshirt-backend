import { useCallback, useEffect, useRef, useState } from "react"
import { Button, Container, Select, Text } from "@medusajs/ui"
import { fetchTransactions, TRANSACTIONS_PER_PAGE, type TransactionFilter, type TransactionPage } from "../../lib/payments"
import { TransactionItem } from "./TransactionItem"

const FILTERS: { value: TransactionFilter; label: string }[] = [
  { value: "open", label: "Cần xem" },
  { value: "matched", label: "Đã vào đơn" },
  { value: "all", label: "Tất cả" },
]

/** Everything the bank reported. What no order claimed comes first */
export function Transactions({ onOpenCount }: { onOpenCount: (n: number) => void }) {
  const [filter, setFilter] = useState<TransactionFilter>("open")
  const [page, setPage] = useState(1)
  const [data, setData] = useState<TransactionPage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const latest = useRef(0)

  const load = useCallback(async () => {
    const request = ++latest.current
    try {
      const result = await fetchTransactions(filter, page)
      if (request !== latest.current) return
      // The last one of the last page may just have been dealt with
      if (result.transactions.length === 0 && page > 1) return setPage(page - 1)
      setData(result)
      setError(null)
      onOpenCount(result.open)
    } catch (e) {
      if (request === latest.current) setError(e instanceof Error ? e.message : "Không tải được giao dịch")
    }
  }, [filter, page, onOpenCount])
  useEffect(() => {
    void load()
  }, [load])

  const pages = data ? Math.max(1, Math.ceil(data.count / TRANSACTIONS_PER_PAGE)) : 1
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-6">
        <Text size="small" className="text-ui-fg-subtle max-w-xl">
          “Cần xem” là tiền đã về nhưng chưa biết của đơn nào, thường vì khách ghi sai nội dung. Gán vào đúng đơn để đơn được in.
        </Text>
        <div className="w-40">
          <Select value={filter} onValueChange={(v) => { setFilter(v as TransactionFilter); setPage(1) }}>
            <Select.Trigger aria-label="Lọc giao dịch"><Select.Value /></Select.Trigger>
            <Select.Content>
              {FILTERS.map((f) => <Select.Item key={f.value} value={f.value}>{f.label}</Select.Item>)}
            </Select.Content>
          </Select>
        </div>
      </div>
      {error && (
        <div className="flex items-center justify-between gap-x-3 px-4 py-4 md:px-6">
          <Text size="small" className="text-ui-fg-error">{error}</Text>
          <Button size="small" variant="secondary" onClick={load}>Thử lại</Button>
        </div>
      )}
      {!data && !error && <Text size="small" className="text-ui-fg-subtle px-6 py-6">Đang tải…</Text>}
      {data?.transactions.length === 0 && (
        <Text size="small" className="text-ui-fg-subtle px-6 py-10 text-center">
          {filter === "open" ? "Không có khoản nào cần xem." : "Chưa có giao dịch nào."}
        </Text>
      )}
      {data?.transactions.map((t) => <TransactionItem key={t.id} transaction={t} onChanged={load} />)}
      {data && pages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 md:px-6">
          <Text size="small" className="text-ui-fg-subtle">Trang {page}/{pages} · {data.count} giao dịch</Text>
          <div className="flex gap-x-2">
            <Button size="small" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</Button>
            <Button size="small" variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Sau</Button>
          </div>
        </div>
      )}
    </Container>
  )
}
