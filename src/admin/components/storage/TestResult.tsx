import { CheckCircleSolid, MinusMini, XCircleSolid } from "@medusajs/icons"
import { Button, Text } from "@medusajs/ui"
import type { ProbeResult, ProbeStep, StorageField } from "../../lib/storage"

const STEP: Record<ProbeStep, string> = {
  write: "Lưu một file thử",
  read: "Đọc lại file",
  list: "Liệt kê file",
  public: "Mở file qua địa chỉ công khai",
  delete: "Xóa file thử",
}

/** The full explanation stands under the value itself */
const FIELD: Record<StorageField, string> = {
  endpoint: "Account ID hoặc địa chỉ máy chủ",
  bucket: "Tên bucket",
  region: "Khu vực",
  public_url: "Địa chỉ công khai",
  access_key_id: "Access Key ID",
  secret_access_key: "Secret Access Key",
}

const ICON = {
  ok: <CheckCircleSolid className="text-ui-tag-green-icon" aria-label="Được" />,
  failed: <XCircleSolid className="text-ui-tag-red-icon" aria-label="Không được" />,
  skipped: <MinusMini className="text-ui-fg-muted" aria-label="Chưa thử" />,
}

type Props = { test: ProbeResult; refused: boolean; saving: boolean; disabled: boolean; onForce: () => void }

export function TestResult({ test, refused, saving, disabled, onForce }: Props) {
  return (
    <div role="status" className="bg-ui-bg-subtle flex flex-col gap-y-3 rounded-lg border px-4 py-3">
      <Text size="small" weight="plus">
        {test.ok ? "Kết nối tốt. Kho này dùng được." : refused ? "Chưa lưu, vì kho này chưa dùng được" : "Kho này chưa dùng được"}
      </Text>
      <ul className="flex flex-col gap-y-1">
        {test.steps.map(({ step, state }) => (
          <li key={step} className="flex items-center gap-x-2">
            {ICON[state]}
            <Text size="small" className={state === "skipped" ? "text-ui-fg-muted" : undefined}>{STEP[step]}</Text>
          </li>
        ))}
      </ul>
      {test.problem && <Text size="small" className="text-ui-fg-error">
          {test.problem.field ? `Hãy sửa mục ${FIELD[test.problem.field]} ở trên.` : `${test.problem.message}.`}
        </Text>}
      {refused && (
        <div className="flex flex-col items-start gap-y-2 border-t pt-3">
          <Text size="small" className="text-ui-fg-subtle">
            Nếu chắc chắn các mục đều đúng, chẳng hạn tên miền mới nối còn chờ chạy, bạn vẫn lưu được. Cho tới khi kho chạy, khách có thể không lưu được thiết kế.
          </Text>
          <Button size="small" variant="secondary" disabled={disabled} isLoading={saving} onClick={onForce}>
            Lưu dù chưa kiểm tra được
          </Button>
        </div>
      )}
    </div>
  )
}
