import type { ShirtType, SizeChartRow } from "@tshirt-platform/shared"

export interface ProductDef {
  shirtType: ShirtType
  title: string
  handle: string
  description: string
  category: string
  collectionHandle: string
  weight: number
  priceVnd: number
  /** SIZES and COLORS when absent */
  sizes?: string[]
  colors?: string[]
  /** For a child: the garment's own measurements. The mockup photos, all of adults, are left out */
  kids?: { chart: SizeChartRow[]; neckFront: number; neckBack: number }
}

const KIDS_COLORS = ["Trắng", "Đen", "Đỏ", "Xanh dương", "Vàng", "Navy"]
const kidsRow = (size: string, shoulder: number, chest: number, length: number): SizeChartRow => ({ size, shoulder, chest, length })

export const PRODUCTS: ProductDef[] = [
  {
    shirtType: "tshirt",
    title: "T-shirt Basic",
    handle: "tshirt-basic",
    description:
      "Áo thun Basic cotton 100%, 180gsm. Thiết kế thoải mái, phù hợp in theo yêu cầu.",
    category: "T-shirt",
    collectionHandle: "tshirt",
    weight: 250,
    priceVnd: 199000,
  },
  {
    shirtType: "tshirt",
    title: "T-shirt Premium",
    handle: "tshirt-premium",
    description:
      "Áo thun Premium cotton compact, 220gsm. Chất vải dày dặn, form đẹp, in sắc nét.",
    category: "T-shirt",
    collectionHandle: "tshirt",
    weight: 300,
    priceVnd: 249000,
  },
  // Two products, because every size of a product is printed in one place: what fits a two-year-old is lost on a teenager
  {
    shirtType: "tshirt",
    title: "Áo thun bé",
    handle: "tshirt-be",
    description: "Áo thun cotton 100%, 180gsm cho bé từ 2 đến 6 tuổi. Mặc đồng bộ với áo người lớn khi đặt cho cả nhà.",
    category: "T-shirt",
    collectionHandle: "tshirt",
    weight: 120,
    priceVnd: 149000,
    colors: KIDS_COLORS,
    kids: { chart: [kidsRow("2 tuổi", 25, 60, 40), kidsRow("4 tuổi", 27, 66, 44), kidsRow("6 tuổi", 29, 72, 48)], neckFront: 5.5, neckBack: 1.5 },
  },
  {
    shirtType: "tshirt",
    title: "Áo thun thiếu nhi",
    handle: "tshirt-thieu-nhi",
    description: "Áo thun cotton 100%, 180gsm cho trẻ từ 8 đến 14 tuổi. Mặc đồng bộ với áo người lớn khi đặt cho cả nhà.",
    category: "T-shirt",
    collectionHandle: "tshirt",
    weight: 170,
    priceVnd: 169000,
    colors: KIDS_COLORS,
    kids: {
      chart: [kidsRow("8 tuổi", 32, 78, 52), kidsRow("10 tuổi", 34, 82, 56), kidsRow("12 tuổi", 36, 86, 60), kidsRow("14 tuổi", 38, 90, 63)],
      neckFront: 6.5, neckBack: 2,
    },
  },
  {
    shirtType: "polo",
    title: "Polo",
    handle: "polo",
    description:
      "Áo Polo cotton pique, 200gsm. Có cổ lịch sự, phù hợp đồng phục và thường ngày.",
    category: "Polo",
    collectionHandle: "polo",
    weight: 280,
    priceVnd: 299000,
  },
  {
    shirtType: "hoodie",
    title: "Hoodie",
    handle: "hoodie",
    description:
      "Áo Hoodie cotton fleece, 320gsm. Ấm áp, có mũ trùm, phù hợp mùa đông.",
    category: "Hoodie",
    collectionHandle: "hoodie",
    weight: 500,
    priceVnd: 399000,
  },
  {
    shirtType: "tote",
    title: "Túi vải",
    handle: "tote",
    description:
      "Túi vải canvas cotton 340gsm, khổ 35 x 40 cm, quai dài đeo vai. In được hai mặt.",
    category: "Túi vải",
    collectionHandle: "tote",
    weight: 180,
    priceVnd: 129000,
    sizes: ["Một cỡ"],
    colors: ["Kem", "Trắng", "Đen", "Navy"],
  },
]
