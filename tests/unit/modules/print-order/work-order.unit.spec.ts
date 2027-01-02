import { planPrint } from "../../../../src/modules/print-order/print-plan"
import { buildPrintSpec, type JobForSpec } from "../../../../src/modules/print-order/print-spec"
import { buildWorkOrderHtml } from "../../../../src/modules/print-order/work-order"
import { drawPlacement } from "../../../../src/modules/print-order/work-order-drawing"
import { DEFAULT_PRINT_CONFIG_META, type PrintConfigMeta, type PrintFilesReport, type PrintMethod } from "@tshirt-platform/shared"
import { job, newPlacement, oldPlacement, report } from "./fixtures"

type Options = {
  job?: JobForSpec
  report?: PrintFilesReport | null
  method?: PrintMethod
  config?: PrintConfigMeta | null
  title?: string
  notes?: string
  hold?: "canceled" | "unpaid"
}

function page({ job: j = job, report: r = report, method, config = null, title = "Áo", notes, hold }: Options = {}) {
  const plan = planPrint(j, config, method)
  const files = r?.files ?? [{ name: "x-original.png", kind: "original" as const, color_hex: null }]
  const spec = buildPrintSpec({ orderNo: "1001", place: { item_no: 1, group: null }, title, job: j, plan, report: r, files, hasProof: false, hold })
  return buildWorkOrderHtml({ spec, proof: null, drawing: drawPlacement(spec, plan, config), notes })
}
/** What a person reads: no tags, no style sheet */
const read = (html: string) => html.replace(/<style>.*?<\/style>/s, "").replace(/<[^>]+>/g, "")

describe("buildWorkOrderHtml", () => {
  it("names order, item and side in the heading that every sheet repeats", () => {
    const head = /<div class="head">(.*?)<\/header>/s.exec(page())?.[1] ?? ""
    expect(read(head)).toContain("Đơn 1001 · Món 1 · Mặt trước")
    expect(page()).toContain(".head{display:table-header-group")
  })

  it("says on every sheet that the money is not there, or that the order was cancelled", () => {
    const head = (html: string) => read(/<div class="head">(.*?)<\/div><\/div>/s.exec(html)?.[0] ?? "")
    expect(read(page({ hold: "unpaid" }))).toMatch(/CHƯA NHẬN TIỀN[^]*Khách chưa chuyển khoản đủ/)
    expect(page({ hold: "unpaid" })).toContain('<div class="stop">CHƯA NHẬN TIỀN</div>')
    expect(page({ hold: "canceled" })).toContain('<div class="stop">ĐƠN ĐÃ HUỶ</div>')
    expect(head(page())).not.toContain("CHƯA NHẬN TIỀN")
    expect(page()).not.toContain('class="stop"')
  })

  it("gives the size of the ink and how to place it", () => {
    const text = read(page())
    expect(text).toContain("Đơn 1001")
    expect(text).toContain("Rộng 15 cm × cao 6,8 cm")
    expect(text).toContain("Từ mép cổ áo đo xuống 6 cm")
    expect(text).toContain("Canh chính giữa áo")
    expect(text).not.toMatch(/HPS|35 cm|350/)
  })

  it.each([
    ["front", 100, "phải 10 cm", "tay trái người mặc"],
    ["front", -100, "trái 10 cm", "tay phải người mặc"],
    ["back", 100, "phải 10 cm", "tay phải người mặc"],
  ] as const)("tells left from right on the %s at %d mm", (side, offset, shown, wearer) => {
    const text = read(page({ job: { ...job, side, placement: { ...newPlacement, side, horizontal_offset_mm: offset } } }))
    expect(text).toContain(shown)
    expect(text).toContain(wearer)
  })

  it("measures a bag from its top edge, and an unknown collar from the shoulder", () => {
    const tote = { ...newPlacement, garment_type: "tote" as const, collar_drop_mm: 0, top_offset_mm: 60 }
    expect(read(page({ job: { ...job, placement: tote } }))).toContain("Từ mép trên đo xuống 8 cm")
    const text = read(page({ job: { ...job, placement: oldPlacement } }))
    expect(text).toContain("Từ điểm cao nhất của vai đo xuống 14 cm")
    expect(text).toContain("Không biết cổ áo sâu bao nhiêu")
  })

  it("claims no size without a report, and says so", () => {
    const html = page({ report: null })
    expect(read(html)).toContain("Chưa đo được")
    expect(read(html)).not.toMatch(/Rộng|\d cm/)
    expect(html).not.toContain("<svg")
  })

  it("says whether the files are mirrored already", () => {
    expect(read(page({ method: "sublimation" }))).toContain("đã lật ngược (như soi gương) sẵn")
    expect(read(page({ method: "vinyl", report: null }))).toContain("File chưa lật ngược")
    expect(read(page())).not.toContain("lật")
  })

  it("tells the PDF for the press from the picture for the eye", () => {
    const files = [
      { name: "a_plates.pdf", kind: "composite" as const, color_hex: null },
      { name: "a_composite.png", kind: "composite" as const, color_hex: null },
    ]
    const html = page({ method: "screen", report: { ...report, files } })
    expect(read(/<tr><th>PDF đủ khuôn.*?<\/tr>/.exec(html)?.[0] ?? "")).toMatch(/cỡ 100%.*a_plates\.pdf$/)
    expect(read(/<tr><th>Hình ghép đủ màu.*?<\/tr>/.exec(html)?.[0] ?? "")).toMatch(/không dùng để in.*a_composite\.png$/)
  })

  it("explains why a plate is larger than the print", () => {
    const files = [{ name: "a_plate-1.png", kind: "plate" as const, color_hex: "#FFFFFF" }]
    expect(read(page({ method: "screen", report: { ...report, files } }))).toContain("lề 1,2 cm chứa dấu canh khuôn")
  })

  it("says that only the cuts of a vinyl print are mirrored", () => {
    const files = [{ name: "a_cut-1.svg", kind: "cut" as const, color_hex: "#FFFFFF" }]
    expect(read(page({ method: "vinyl", report: { ...report, files } }))).toContain("File cắt đã lật ngược (như soi gương) sẵn")
  })

  it("draws to scale only when the ordered size is known", () => {
    expect(read(page({ config: DEFAULT_PRINT_CONFIG_META }))).toContain("vẽ đúng tỉ lệ size L")
    expect(read(page())).toContain("không đúng tỉ lệ")
  })

  it("escapes customer-controlled values", () => {
    const evil = `<img src=x onerror=alert(1)>`
    const html = page({
      job: { ...job, color_name: evil, garment_size: evil, supplier_color_code: evil, color_hex: `"><script>` },
      title: evil,
      notes: "<script>steal()</script>",
    })
    expect(html).not.toContain("<img src=x")
    expect(html).not.toContain("<script>")
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;")
  })
})
