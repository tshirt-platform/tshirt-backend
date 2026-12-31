import { Badge, Button, Container, Heading, InlineTip, Text, usePrompt } from "@medusajs/ui"
import type { StorageView } from "../../lib/storage"

const SOURCE: Record<StorageView["source"], { label: string; color: "green" | "blue" | "orange" | "red" }> = {
  admin: { label: "Cài trong trang này", color: "green" },
  environment: { label: "Cài sẵn trên máy chủ", color: "blue" },
  local: { label: "Tạm thời", color: "orange" },
  none: { label: "Chưa có nơi lưu", color: "red" },
}

type Props = { view: StorageView; dropping: boolean; disabled: boolean; onDrop: () => void }

/** Where files go right now, who decided that, and what is wrong with it */
export function StorageNow({ view, dropping, disabled, onDrop }: Props) {
  const confirm = usePrompt()
  const { label, color } = SOURCE[view.source]
  // Without another storage to fall back on, leaving this one would stop customers from saving designs
  const canDrop = view.saved !== null && (view.environment !== null || !view.production)
  const fallback = view.environment ? `kho “${view.environment.bucket}” cài sẵn trên máy chủ` : "ổ đĩa của máy chủ"

  async function drop() {
    const agreed = await confirm({
      title: "Bỏ cài đặt trong trang này?",
      description: `File mới sẽ vào ${fallback}. Khóa đã lưu bị xóa, muốn dùng lại phải nhập lại. File cũ vẫn mở được nếu bạn giữ nguyên bucket.`,
      confirmText: "Bỏ cài đặt",
      cancelText: "Giữ lại",
    })
    if (agreed) onDrop()
  }

  return (
    <Container className="flex flex-col gap-y-3 px-4 py-4 md:px-6">
      <div>
        <Heading level="h1">Lưu trữ file</Heading>
        <Text size="small" className="text-ui-fg-subtle">Nơi giữ thiết kế của khách, file in và ảnh sản phẩm.</Text>
      </div>
      <div className="bg-ui-bg-subtle flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
        <div className="flex min-w-0 flex-col gap-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Text size="small" weight="plus">
              {view.bucket ? `Đang lưu vào bucket “${view.bucket}”` : view.source === "local" ? "Đang lưu trên ổ đĩa của máy chủ" : "Khách chưa lưu được thiết kế"}
            </Text>
            <Badge size="2xsmall" color={color}>{label}</Badge>
          </div>
          {view.address && <Text size="small" className="text-ui-fg-subtle break-all">{view.address}</Text>}
        </div>
        {canDrop && (
          <Button size="small" variant="secondary" disabled={disabled} isLoading={dropping} onClick={drop}>
            {view.environment ? "Dùng lại kho cài sẵn" : "Dùng lại ổ đĩa"}
          </Button>
        )}
      </div>
      {view.locked && (
        <InlineTip variant="error" label="Cần nhập lại khóa">
          Mã bí mật của máy chủ đã đổi nên không đọc được khóa đã lưu. Hãy nhập lại hai khóa bên dưới rồi bấm Lưu.
        </InlineTip>
      )}
      {!view.locked && view.saved && !view.saved.checked && (
        <InlineTip variant="warning" label="Chưa kiểm tra được">
          Cài đặt này được lưu khi kiểm tra kết nối chưa thành công. Khách có thể không lưu được thiết kế. Hãy bấm Kiểm tra kết nối.
        </InlineTip>
      )}
      {view.source === "local" && (
        <InlineTip variant="info" label="Chỉ nên dùng để thử">
          File trên ổ đĩa có thể mất khi cập nhật hoặc chuyển máy chủ. Trước khi bán hàng, hãy nối một kho lưu trữ bên dưới.
        </InlineTip>
      )}
      {view.source === "none" && !view.locked && (
        <InlineTip variant="error" label="Việc cần làm trước khi bán">
          Chưa nối kho lưu trữ thì khách không lưu được thiết kế và bạn không tải được ảnh sản phẩm lên. Hãy làm theo các bước bên dưới.
        </InlineTip>
      )}
    </Container>
  )
}
