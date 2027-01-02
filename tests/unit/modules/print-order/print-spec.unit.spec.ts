import { planPrint } from "../../../../src/modules/print-order/print-plan"
import { buildPrintSpec, type SpecInput } from "../../../../src/modules/print-order/print-spec"
import { job, report } from "./fixtures"

const input = (over: Partial<SpecInput> = {}): SpecInput => ({
  orderNo: "1001",
  place: { item_no: 1, group: null },
  title: "T-shirt Basic",
  job,
  plan: planPrint(over.job ?? job, null),
  report,
  files: report.files,
  hasProof: true,
  ...over,
})
const codes = (over: Partial<SpecInput>) => buildPrintSpec(input(over)).warnings.map((w) => w.code)

describe("buildPrintSpec", () => {
  it("describes the garment, the ink and where it goes", () => {
    expect(buildPrintSpec(input())).toEqual({
      spec_version: "2.0",
      order_no: "1001",
      item_no: 1,
      group: null,
      several: false,
      job_id: "pj_1",
      garment: {
        title: "T-shirt Basic", type: "tshirt", size: "L", color_name: "Đen", color_hex: "#1A1A1A",
        supplier_color_code: "BLK-01", quantity: 2,
      },
      prints: [
        {
          side: "front",
          method: "dtg",
          ordered_method: "dtg",
          processed: true,
          mirrored: false,
          white_underbase: true,
          files: report.files,
          dpi: 300,
          print_size_mm: { width: 150, height: 68 },
          placement: {
            reference: "HPS", top_offset_mm: 140, below_collar_mm: 60, horizontal: "center", horizontal_offset_mm: 0,
          },
          frame: { width_mm: 350, height_mm: 500, artwork_px: { width: 4134, height: 5906 } },
          ink_colors: report.colors,
        },
      ],
      proof_file: "proof-front.jpg",
      warnings: [],
    })
  })

  it("says when a piece of a group is not where the group has its pictures", () => {
    // The ink is 150 x 68 mm, 60 mm below the collar and in the middle
    const inSlot = (slot: object) => codes({ job: { ...job, group: { id: "g", kind: "pictures", no: 1, slots: { front: { width_mm: 270, height_mm: 320, top_mm: 60, ...slot } } } } })
    expect(inSlot({})).toEqual([])
    expect(inSlot({ top_mm: 61.5 })).toEqual([])
    expect(inSlot({ top_mm: 70 })).toEqual(["off_slot"])
    expect(inSlot({ width_mm: 100 })).toEqual(["off_slot"])
  })

  it("claims no size when the artwork was not measured", () => {
    const spec = buildPrintSpec(input({ report: null, plan: planPrint(job, null, "vinyl") }))
    expect(spec.prints[0]).toMatchObject({ processed: false, mirrored: false, print_size_mm: null, placement: null })
    expect(spec.warnings.map((w) => w.code)).toEqual(["not_processed"])
  })

  it("does not suggest trying again when the artwork itself was refused", () => {
    expect(codes({ report: null, refused: true })).toEqual(["artwork_refused"])
  })

  it("flags a legacy job that has no placement or garment data", () => {
    const legacy = { id: "pj_9", order_id: "o", design_png_url: "https://s3/a.png", design_json_url: "https://s3/a.json" }
    expect(codes({ job: legacy, report: null, hasProof: false })).toEqual([
      "no_placement", "no_size", "no_color", "underbase_unknown", "no_proof",
    ])
  })

  it("passes the report's warnings on once, with what to do", () => {
    const thin = { ...report, warnings: [{ code: "thin_lines" as const, value: 0.31 }] }
    const [warning] = buildPrintSpec(input({ report: thin })).warnings
    expect(warning).toMatchObject({ code: "thin_lines", value: 0.31 })
    expect(warning.problem).toContain("0,3 mm")
    expect(warning.problem).toContain("0,7 mm")
    expect(codes({ report: { ...report, ink_mm: null, warnings: [{ code: "size_mismatch", value: 20 }, { code: "empty", value: null }] } })).toEqual(["empty"])
  })

  it("warns about a dark garment without white ink even when the renderer is down", () => {
    expect(codes({ report: null, plan: planPrint(job, null, "sublimation") })).toEqual(["not_processed", "dark_garment"])
  })
})
