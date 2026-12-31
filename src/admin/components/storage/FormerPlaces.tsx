import { Button, Container, Heading, Text, usePrompt } from "@medusajs/ui"
import type { StorageView } from "../../lib/storage"

type Props = { places: StorageView["former"]; disabled: boolean; onForget: (address: string) => void }

/** Moving to another bucket does not move the files, so the shop has to keep the old places */
export function FormerPlaces({ places, disabled, onForget }: Props) {
  const confirm = usePrompt()
  if (places.length === 0) return null

  async function forget(address: string) {
    const agreed = await confirm({
      title: "Bỏ nơi lưu này?",
      description: `Cửa hàng sẽ không lấy file từ ${address} nữa. Đơn cũ có file ở đó sẽ không tải được file in. Chỉ bỏ khi bucket này không còn là của bạn, hoặc không còn đơn nào cần tới.`,
      confirmText: "Bỏ nơi lưu",
      cancelText: "Giữ lại",
    })
    if (agreed) onForget(address)
  }

  return (
    <Container className="flex flex-col gap-y-2 px-4 py-4 md:px-6">
      <Heading level="h2">Nơi lưu trước đây</Heading>
      <Text size="small" className="text-ui-fg-subtle">
        File cũ không tự chuyển sang kho mới. Đơn cũ vẫn lấy ảnh và file in từ những nơi này, nên đừng xóa và đừng tắt chế độ công khai của chúng.
      </Text>
      <ul className="flex flex-col divide-y">
        {places.map(({ kind, address, removable }) => (
          <li key={address} className="flex min-h-10 items-center justify-between gap-x-3 py-1">
            <Text size="small" className="min-w-0 break-all">{kind === "disk" ? "Ổ đĩa của máy chủ: " : "Bucket: "}{address}</Text>
            {removable && (
              <Button size="small" variant="transparent" disabled={disabled} aria-label={`Bỏ ${address}`} onClick={() => forget(address)}>Bỏ</Button>
            )}
          </li>
        ))}
      </ul>
    </Container>
  )
}
