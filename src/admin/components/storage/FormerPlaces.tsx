import { Container, Heading, Text } from "@medusajs/ui"
import type { StorageView } from "../../lib/storage"

/** Moving to another bucket does not move the files, so the shop has to keep the old places */
export function FormerPlaces({ places }: { places: StorageView["former"] }) {
  if (places.length === 0) return null
  return (
    <Container className="flex flex-col gap-y-2 px-4 py-4 md:px-6">
      <Heading level="h2">Nơi lưu trước đây</Heading>
      <Text size="small" className="text-ui-fg-subtle">
        File cũ không tự chuyển sang kho mới. Đơn cũ vẫn lấy ảnh và file in từ những nơi này, nên đừng xóa và đừng tắt chế độ công khai của chúng.
      </Text>
      <ul className="flex flex-col gap-y-1">
        {places.map(({ kind, address }) => (
          <li key={address}>
            <Text size="small" className="break-all">{kind === "disk" ? "Ổ đĩa của máy chủ: " : "Bucket: "}{address}</Text>
          </li>
        ))}
      </ul>
    </Container>
  )
}
