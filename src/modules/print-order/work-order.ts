import { isFlatPanel, PRINT_METHODS, type DesignSide } from "@tshirt-platform/shared"
import { METHOD_LABEL } from "../../lib/print-board/labels"
import { groupTitle, wearerText } from "./group-words"
import { cm, escapeHtml } from "./html"
import type { PrintSpec, SpecPrint } from "./print-spec"
import { CENTER_TOLERANCE_MM, type PlacementDrawing } from "./work-order-drawing"
import { fileRows, METHOD_TEXT, mirrorText } from "./work-order-files"
import { WORK_ORDER_CSS } from "./work-order-style"

const SIDE: Record<DesignSide, string> = { front: "Mặt trước", back: "Mặt sau" }

/** Embedded, so the page still shows it when opened straight from the zip */
function proofImage(proof: Uint8Array): string {
  const type = proof[0] === 0x89 && proof[1] === 0x50 ? "image/png" : "image/jpeg"
  return `<img alt="Ảnh mẫu" src="data:${type};base64,${Buffer.from(proof).toString("base64")}">`
}

function verticalText(spec: PrintSpec, at: NonNullable<SpecPrint["placement"]>): string {
  if (isFlatPanel(spec.garment.type)) return `Từ mép trên đo xuống <b>${cm(at.below_collar_mm ?? at.top_offset_mm)}</b> là tới cạnh trên của hình.`
  if (at.below_collar_mm === null) return `Từ điểm cao nhất của vai đo xuống <b>${cm(at.top_offset_mm)}</b> là tới cạnh trên của hình.`
  const edge = spec.garment.type === "hoodie" ? "mép cổ áo (chỗ mũ nối vào thân)" : "mép cổ áo"
  return `Từ ${edge} đo xuống <b>${cm(at.below_collar_mm)}</b> là tới cạnh trên của hình.`
}

function horizontalText(spec: PrintSpec, side: DesignSide, offset: number): string {
  const item = isFlatPanel(spec.garment.type) ? "sản phẩm" : "áo"
  if (Math.abs(offset) < CENTER_TOLERANCE_MM) return `Canh <b>chính giữa</b> ${item} theo chiều ngang.`
  const toRight = offset > 0
  const wearer = item === "áo" ? `, tức phía tay ${toRight === (side === "front") ? "trái" : "phải"} người mặc` : ""
  return `Tâm hình lệch sang <b>${toRight ? "phải" : "trái"} ${cm(Math.abs(offset))}</b> so với giữa ${item} (khi nhìn vào mặt đang in${wearer}).`
}

/** One A4 page for the person at the press; every value is escaped because customers influence them */
export function buildWorkOrderHtml(input: {
  spec: PrintSpec
  proof: Uint8Array | null
  drawing: PlacementDrawing | null
  notes?: string | null
}): string {
  const { spec, drawing, notes } = input
  const { garment } = spec
  const print = spec.prints[0]
  const color = garment.color_hex ? `<i class="sw" style="background:${garment.color_hex}"></i>` : ""
  const code = garment.supplier_color_code ? `<small>Mã màu ${escapeHtml(garment.supplier_color_code)}</small>` : ""
  const mirror = mirrorText(print, PRINT_METHODS[print.method].mirrored)
  const switched =
    print.method === print.ordered_method ? "" : `<div>Sản phẩm này thường ${METHOD_LABEL[print.ordered_method]}; gói này làm cho ${METHOD_LABEL[print.method]}.</div>`
  const size = print.print_size_mm
  // Repeated on every page with the heading: this sheet may lie on the press without its first page
  const stop = spec.warnings.find((w) => w.code === "unpaid" || w.code === "order_canceled")
  const where = spec.group ? groupTitle(spec.group) + (spec.several ? "" : `, số ${spec.group.no}/${spec.group.of}`) : `Món ${spec.item_no}`
  const wearer = spec.group && !spec.several ? wearerText(spec.group) : ""
  const fact = (label: string, html: string, wide = false) => `<div class="fact${wide ? " wide" : ""}"><span>${label}</span><strong>${html}</strong></div>`

  return `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Phiếu in ${escapeHtml(spec.order_no)} ${escapeHtml(where)} ${SIDE[print.side].toLowerCase()}</title>
<style>${WORK_ORDER_CSS}</style></head><body><main>
<div class="head"><header><h1>Đơn ${escapeHtml(spec.order_no)} · ${escapeHtml(where)} · ${SIDE[print.side]}</h1><div>Phiếu in · Mã ${escapeHtml(spec.job_id)}</div></header>${stop ? `<div class="stop">${escapeHtml(stop.problem.replace(/\.$/, ""))}</div>` : ""}</div>
<div class="rest"><div class="body">
<section class="facts">
${fact("Sản phẩm", escapeHtml(garment.title ?? "Xem ảnh mẫu"), true)}
${fact("Màu", `${color}${escapeHtml(garment.color_name ?? "Chưa rõ")}${code}`)}
${fact("Size", escapeHtml(garment.size ?? "Chưa rõ"))}
${fact("Số lượng", String(garment.quantity))}
${fact("In ở", SIDE[print.side])}
</section>
${spec.several ? '<div class="wearer">Một file dùng chung cho mọi size ghi ở trên</div>' : ""}${wearer ? `<div class="wearer">Của <b>${escapeHtml(wearer)}</b></div>` : ""}
${spec.warnings.length ? `<section class="warn"><h2>Cần xem trước khi in</h2><ul>${spec.warnings.map((w) => `<li><b>${escapeHtml(w.problem)}</b> ${escapeHtml(w.action)}</li>`).join("")}</ul></section>` : ""}
<table>
<tr><th>Cách in</th><td><b>${METHOD_LABEL[print.method]}.</b> ${METHOD_TEXT[print.method]}${switched}${mirror ? `<div class="mirror">${mirror}</div>` : ""}</td></tr>
<tr><th>Cỡ hình</th><td>${size ? `<b class="big">Rộng ${cm(size.width)} × cao ${cm(size.height)}</b> Đo phần có mực, không tính nền trống.` : "<b>Chưa đo được.</b> Xem khung vàng phía trên."}</td></tr>
<tr><th>Vị trí</th><td>${print.placement ? `<div>${verticalText(spec, print.placement)}</div><div>${horizontalText(spec, print.side, print.placement.horizontal_offset_mm)}</div>` : "Đặt theo ảnh mẫu, hỏi cửa hàng khoảng cách."}</td></tr>
${fileRows(print)}
</table>
<section class="pictures">
${drawing ? `<figure class="drawing">${drawing.svg}<figcaption>${drawing.toScale ? `Vị trí in, vẽ đúng tỉ lệ size ${escapeHtml(garment.size)}` : "Vị trí in, hình minh hoạ không đúng tỉ lệ"}</figcaption></figure>` : ""}
${input.proof ? `<figure>${proofImage(input.proof)}<figcaption>Ảnh mẫu của khách</figcaption></figure>` : ""}
</section>
${notes ? `<section class="notes"><h2>Ghi chú của cửa hàng</h2><p>${escapeHtml(notes)}</p></section>` : ""}
</div></div></main></body></html>
`
}
