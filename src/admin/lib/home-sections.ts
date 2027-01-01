import type { SiteGroups } from "./site"

export type HomeSection = SiteGroups["home"]["sections"][number]
export type SectionOf<T extends HomeSection["type"]> = Extract<HomeSection, { type: T }>

export const SECTION_LABEL: Record<HomeSection["type"], { name: string; text: string }> = {
  hero: { name: "Đầu trang", text: "Khách gõ một câu và thấy nó trên áo" },
  on_people: { name: "Áo trên người mặc", text: "Câu của khách trên ảnh người thật" },
  products: { name: "Sản phẩm", text: "Vài sản phẩm và nút xem tất cả" },
  templates: { name: "Mẫu có sẵn", text: "Lấy từ trang Mẫu thiết kế" },
  process: { name: "Quy trình in", text: "Sáu bước, mỗi bước có một cảnh 3D" },
  prices: { name: "Bảng giá", text: "Tên và giá lấy từ sản phẩm" },
  questions: { name: "Hỏi đáp", text: "Câu hỏi khách hay hỏi" },
  closing: { name: "Lời mời cuối trang", text: "Câu kết và nút chọn áo" },
  custom: { name: "Phần tự thêm", text: "Tiêu đề, nội dung, ảnh và nút" },
}

export const newSection = (): SectionOf<"custom"> => ({
  id: `custom-${Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, "0")).join("")}`,
  type: "custom", visible: true, title: "", body: "", image_url: null, button_label: "", button_href: "",
})
