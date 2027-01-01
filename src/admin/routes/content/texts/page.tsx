import { useMemo, useState } from "react"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, InlineTip, Input, Label, Select, Skeleton, Switch, Text } from "@medusajs/ui"
import { Failed, SaveBar } from "../../../components/content/Shell"
import { TextRow } from "../../../components/content/TextRow"
import { useTexts } from "../../../components/content/useTexts"
import { ALL, matching, orphans, placesIn, wordingOf, type TextFilter } from "../../../lib/site-texts"

/** Hundreds of fields at once make typing slow */
const AT_ONCE = 60

const TextsPage = () => {
  const { view, draft, error, saving, count, load, write, clear, save, undo } = useTexts()
  const [filter, setFilter] = useState<TextFilter>({ search: "", place: ALL, changedOnly: false })
  const [limit, setLimit] = useState(AT_ONCE)
  const narrow = (part: Partial<TextFilter>) => {
    setFilter((f) => ({ ...f, ...part }))
    setLimit(AT_ONCE)
  }

  const catalog = view?.catalog ?? null
  const places = useMemo(() => placesIn(catalog ?? []), [catalog])
  const found = catalog ? matching(catalog, draft, filter) : []
  const shown = found.slice(0, limit)
  const lost = catalog ? orphans(catalog, draft) : []

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="flex flex-col gap-y-3 px-4 py-4 md:px-6">
        <div className="max-w-2xl">
          <Heading level="h1">Chữ trên giao diện</Heading>
          <Text size="small" className="text-ui-fg-subtle">Chữ trên nút, tiêu đề, thông báo và các câu hướng dẫn của trang cửa hàng. Sửa ngay trong ô, rồi bấm Lưu.</Text>
        </div>
        {catalog && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-full sm:w-72"><Input type="search" aria-label="Tìm chữ" placeholder="Tìm theo chữ đang hiện" value={filter.search} onChange={(e) => narrow({ search: e.target.value })} /></div>
            <div className="w-full sm:w-60">
              <Select value={filter.place} onValueChange={(place) => narrow({ place })}>
                <Select.Trigger aria-label="Khu vực"><Select.Value /></Select.Trigger>
                <Select.Content>
                  <Select.Item value={ALL}>Mọi khu vực</Select.Item>
                  {places.map((p) => <Select.Item key={p} value={p}>{p}</Select.Item>)}
                </Select.Content>
              </Select>
            </div>
            <div className="flex items-center gap-x-2">
              <Switch id="changed-only" size="small" checked={filter.changedOnly} onCheckedChange={(changedOnly) => narrow({ changedOnly })} />
              <Label size="small" htmlFor="changed-only">Chỉ chữ đã đổi ({Object.keys(draft).length - lost.length})</Label>
            </div>
          </div>
        )}
      </Container>

      {error && <Failed message={error} onRetry={load} />}
      {!view && !error && <Skeleton className="h-96 w-full rounded-lg" />}
      {view && !catalog && (
        <>
          <Failed message={view.message ?? "Chưa đọc được danh sách chữ từ trang cửa hàng."} onRetry={load} />
          {Object.keys(view.texts).length > 0 && (
            <Container className="px-4 py-4 md:px-6">
              <Text size="small" weight="plus">Chữ bạn đã đổi ({Object.keys(view.texts).length})</Text>
              <ul className="text-ui-fg-subtle txt-compact-small mt-2 flex list-disc flex-col gap-y-1 pl-5">{Object.entries(view.texts).map(([key, text]) => <li key={key}>{text}</li>)}</ul>
            </Container>
          )}
        </>
      )}
      {lost.length > 0 && (
        <InlineTip label="Chữ không còn dùng" variant="info">
          {lost.length} chữ bạn đã đổi không còn trên trang cửa hàng: {lost.map((k) => `“${draft[k]}”`).join(", ")}.{" "}
          <button type="button" className="text-ui-fg-interactive" onClick={() => clear(lost)}>Bỏ chúng đi</button>
        </InlineTip>
      )}
      {catalog && found.length === 0 && <Container className="px-6 py-12 text-center"><Text size="small" className="text-ui-fg-subtle">{filter.changedOnly && !filter.search ? "Chưa có chữ nào được đổi ở đây." : "Không tìm thấy chữ nào. Hãy thử từ khác hoặc chọn mọi khu vực."}</Text></Container>}
      {placesIn(shown).map((place) => (
        <Container key={place} className="divide-y p-0">
          <Heading level="h2" className="px-4 py-3 md:px-6">{place}</Heading>
          <ul className="divide-y">
            {shown.filter((t) => t.place === place).map((t) => <TextRow key={t.key} text={t} value={wordingOf(t, draft)} changed={draft[t.key] !== undefined} onChange={write} />)}
          </ul>
        </Container>
      ))}
      {found.length > shown.length && (
        <div className="flex items-center justify-center gap-x-3 py-2">
          <Text size="small" className="text-ui-fg-subtle">Đang hiện {shown.length} trên {found.length} chữ</Text>
          <Button size="small" variant="secondary" onClick={() => setLimit(limit + AT_ONCE)}>Xem thêm</Button>
        </div>
      )}
      <SaveBar changed={count > 0} saving={saving} save={() => void save()} undo={undo} note={`${count} chữ chưa lưu`} />
    </div>
  )
}

export const config = defineRouteConfig({ label: "Chữ trên giao diện", rank: 8 })

export default TextsPage
