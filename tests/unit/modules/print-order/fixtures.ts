import { strToU8, zipSync } from "fflate"
import { DEFAULT_PRINT_CONFIG_META, type PrintConfigMeta, type PrintFilesReport, type PrintPlacement } from "@tshirt-platform/shared"
import type { JobForSpec } from "../../../../src/modules/print-order/print-spec"

/** As the store recorded it before products had a print setup */
export const oldPlacement: PrintPlacement = {
  side: "front",
  print_size_mm: { width: 350, height: 500 },
  artwork_px: { width: 4134, height: 5906 },
  dpi: 300,
  reference: "HPS",
  top_offset_mm: 120,
  horizontal_offset_mm: 0,
}

export const newPlacement: PrintPlacement = {
  ...oldPlacement,
  method: "dtg",
  garment_type: "tshirt",
  collar_drop_mm: 80,
  min_line_mm: 0.7,
  max_colors: null,
}

export const job: JobForSpec = {
  id: "pj_1",
  order_id: "order_1",
  side: "front",
  quantity: 2,
  garment_size: "L",
  color_name: "Đen",
  color_hex: "#1A1A1A",
  supplier_color_code: "BLK-01",
  needs_underbase: true,
  placement: newPlacement,
  design_png_url: "https://s3/front.png",
  design_json_url: "https://s3/front.json",
  preview_url: "https://s3/front.jpg",
}

export const screenConfig: PrintConfigMeta = {
  ...DEFAULT_PRINT_CONFIG_META,
  print: { method: "screen", dpi: 300, min_image_dpi: 150, min_line_mm: 0.6, max_colors: 2, frames: {} },
}

/** A 150 mm wide text in the middle of the 350 mm frame, 20 mm below its top */
export const report: PrintFilesReport = {
  ink_mm: { x: 100, y: 20, width: 150, height: 68 },
  files: [{ name: "1001-1-L-BLK01-front.png", kind: "artwork", color_hex: null }],
  colors: [{ hex: "#FFFFFF", share: 1 }],
  warnings: [],
}

export const renderZip = (content: object = report, files: Record<string, string> = { "1001-1-L-BLK01-front.png": "INK" }) =>
  zipSync({
    "report.json": strToU8(JSON.stringify(content)),
    ...Object.fromEntries(Object.entries(files).map(([name, body]) => [name, strToU8(body)])),
  })
