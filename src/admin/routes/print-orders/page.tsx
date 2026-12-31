import { useEffect, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowPath, Swatch } from "@medusajs/icons"
import { Button, Container, Heading, Input, Skeleton, Text } from "@medusajs/ui"
import { OrderCard } from "../../components/print-orders/OrderCard"
import { StatusTabs } from "../../components/print-orders/StatusTabs"
import { useBoard } from "../../components/print-orders/useBoard"
import { PAGE_SIZE } from "../../lib/print-board"

const PrintOrdersPage = () => {
  // The filter lives in the address, so coming back from an order keeps the place
  const [params, setParams] = useSearchParams()
  const status = params.get("status") ?? ""
  const q = params.get("q") ?? ""
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1)
  const { data, error, loading, reload } = useBoard(status, q, page)
  const [search, setSearch] = useState(q)
  const asked = useRef(q)
  const pages = data ? Math.max(1, Math.ceil(data.count / PAGE_SIZE)) : 1

  function show(change: { status?: string; q?: string; page?: number }) {
    const next = { status, q, page: 1, ...change }
    setParams({
      ...(next.status ? { status: next.status } : {}),
      ...(next.q ? { q: next.q } : {}),
      ...(next.page > 1 ? { page: String(next.page) } : {}),
    }, { replace: true })
  }

  useEffect(() => {
    const text = search.trim()
    if (text === q) return
    const timer = setTimeout(() => {
      asked.current = text
      show({ q: text })
    }, 350)
    return () => clearTimeout(timer)
  }, [search, status])

  // The address changed from outside the box, such as by the menu link
  useEffect(() => {
    if (q === asked.current) return
    asked.current = q
    setSearch(q)
  }, [q])

  // The last order of the last page may just have moved to another tab
  useEffect(() => {
    if (!loading && !error && page > pages) show({ page: pages })
  }, [loading, error, page, pages])

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="flex flex-col gap-y-3 px-4 py-4 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Heading level="h1">Đơn in</Heading>
          <div className="flex w-full gap-x-2 sm:w-auto">
            <div className="flex-1 sm:w-80">
              <Input
                type="search"
                aria-label="Tìm đơn"
                placeholder="Số đơn, tên, điện thoại, mã vận đơn"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button variant="secondary" size="small" disabled={loading} onClick={reload}>
              <ArrowPath /> Tải lại
            </Button>
          </div>
        </div>
        <StatusTabs value={status} counts={data?.counts} onChange={(s) => show({ status: s })} />
        {status === "waiting_payment" && (
          <Text size="small" className="text-ui-fg-subtle">
            Đơn tự sang “Chờ duyệt bản in” khi tiền về. Khách báo đã chuyển mà đơn vẫn chờ?{" "}
            <Link to="/settings/payments?tab=transactions" className="text-ui-fg-interactive">Xem các khoản tiền đã về</Link>
          </Text>
        )}
        {status === "to_return" && (
          <Text size="small" className="text-ui-fg-subtle">
            Khách chuyển dư, chuyển hai lần hoặc đơn đã huỷ sau khi trả tiền. Tự chuyển khoản lại cho khách rồi bấm “Đã trả lại khách” để đơn rời khỏi đây.
          </Text>
        )}
      </Container>

      {error && (
        <Container className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-6">
          <Text size="small" className="text-ui-fg-error">{error}</Text>
          <Button size="small" variant="secondary" onClick={reload}>Thử lại</Button>
        </Container>
      )}

      {!data && !error && [1, 2, 3].map((n) => <Skeleton key={n} className="h-56 w-full rounded-lg" />)}

      {data && !error && data.orders.length === 0 && !loading && (
        <Container className="px-6 py-12 text-center">
          <Text weight="plus">{q ? "Không tìm thấy đơn nào" : status === "to_return" ? "Không nợ tiền khách nào" : "Chưa có đơn nào ở đây"}</Text>
          <Text size="small" className="text-ui-fg-subtle">
            {q ? "Hãy thử số đơn, tên hoặc số điện thoại khác." : status === "to_return" ? "Đơn phải trả lại tiền sẽ tự hiện ở đây." : "Đơn có áo in sẽ tự hiện ở đây khi khách đặt hàng."}
          </Text>
        </Container>
      )}

      {data && (
        <div className={loading ? "flex flex-col gap-y-3 opacity-60" : "flex flex-col gap-y-3"} aria-busy={loading}>
          {data.orders.map((order) => <OrderCard key={order.id} order={order} onChanged={reload} />)}
        </div>
      )}

      {data && pages > 1 && (
        <div className="flex items-center justify-between px-1">
          <Text size="small" className="text-ui-fg-subtle">Trang {page}/{pages} · {data.count} đơn</Text>
          <div className="flex gap-x-2">
            <Button size="small" variant="secondary" disabled={page <= 1 || loading} onClick={() => show({ page: page - 1 })}>Trước</Button>
            <Button size="small" variant="secondary" disabled={page >= pages || loading} onClick={() => show({ page: page + 1 })}>Sau</Button>
          </div>
        </div>
      )}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Đơn in", icon: Swatch })

export default PrintOrdersPage
