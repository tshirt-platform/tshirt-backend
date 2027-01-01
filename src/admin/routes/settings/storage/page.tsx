import type { FormEvent } from "react"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, RadioGroup, Skeleton, Text } from "@medusajs/ui"
import { Cleanup } from "../../../components/storage/Cleanup"
import { FormerPlaces } from "../../../components/storage/FormerPlaces"
import { StorageNow } from "../../../components/storage/StorageNow"
import { R2Steps, S3Steps } from "../../../components/storage/StorageSteps"
import { TestResult } from "../../../components/storage/TestResult"
import { useStorage } from "../../../components/storage/useStorage"

const StoragePage = () => {
  const store = useStorage()
  const { view, input, busy } = store

  if (store.loadError) {
    return (
      <Container className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-6">
        <Text size="small" className="text-ui-fg-error">{store.loadError}</Text>
        <Button size="small" variant="secondary" onClick={store.load}>Thử lại</Button>
      </Container>
    )
  }
  if (!view || !input) return <Skeleton className="h-96 w-full rounded-lg" />

  function submit(e: FormEvent) {
    e.preventDefault()
    void store.save()
  }

  return (
    <div className="flex flex-col gap-y-3">
      <StorageNow view={view} dropping={busy === "drop"} disabled={busy !== null} onDrop={store.drop} />

      <Container className="px-4 py-4 md:px-6">
        <form onSubmit={submit} className="flex flex-col gap-y-6" noValidate>
          <div className="flex flex-col gap-y-3">
            <Heading level="h2">{view.saved ? "Sửa kho lưu trữ" : "Nối kho lưu trữ"}</Heading>
            <RadioGroup
              className="grid gap-3 md:grid-cols-2"
              aria-label="Nhà cung cấp"
              value={input.provider}
              disabled={busy !== null}
              onValueChange={(provider) => store.change({ provider: provider === "s3" ? "s3" : "r2", region: "" })}
            >
              <RadioGroup.ChoiceBox value="r2" label="Cloudflare R2" description="Nên chọn nếu bạn chưa có kho nào." />
              <RadioGroup.ChoiceBox value="s3" label="Amazon S3 hoặc tương thích S3" description="Khi bạn đã có bucket ở nơi khác." />
            </RadioGroup>
          </div>

          {input.provider === "r2" ? <R2Steps store={store} view={view} /> : <S3Steps store={store} view={view} />}

          {store.test && (
            <TestResult
              test={store.test}
              refused={store.refused}
              saving={busy === "force"}
              disabled={busy !== null}
              onForce={() => store.save(true)}
            />
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t pt-4">
            <Text size="small" className="text-ui-fg-subtle flex-1 basis-60">Bấm Lưu sẽ tự kiểm tra kết nối trước.</Text>
            <Button type="button" size="small" variant="secondary" disabled={busy !== null} isLoading={busy === "test"} onClick={store.check}>
              Kiểm tra kết nối
            </Button>
            <Button type="submit" size="small" disabled={busy !== null} isLoading={busy === "save"}>Lưu</Button>
          </div>
        </form>
      </Container>

      <FormerPlaces places={view.former} disabled={busy !== null} onForget={store.forget} />
      <Cleanup />
    </div>
  )
}

export const config = defineRouteConfig({ label: "Lưu trữ file" })

export default StoragePage
