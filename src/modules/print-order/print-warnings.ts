import type { PrintFilesWarning, PrintMethod } from "@tshirt-platform/shared"
import type { SharpenProblem } from "./drawn-pictures"
import { METHOD_LABEL } from "../../lib/print-board/labels"

type OwnCode =
  | "order_canceled"
  | "unpaid"
  | "not_processed"
  | "artwork_refused"
  | SharpenProblem
  | "no_placement"
  | "off_slot"
  | "no_collar"
  | "no_size"
  | "no_color"
  | "underbase_unknown"
  | "no_proof"

export type WarningCode = PrintFilesWarning["code"] | OwnCode

export type SpecWarning = {
  code: WarningCode
  value: number | null
  /** What is wrong, then what to do about it, in Vietnamese for the shop */
  problem: string
  action: string
}

export type WarningContext = { method: PrintMethod; minLineMm: number; maxColors: number | null; dpi: number | null }

export const decimal = (v: number): string => String(Math.round(v * 10) / 10).replace(".", ",")

/** The renderer makes no more plates than this, whatever the product allows */
const MOST_INKS = 12

const SOFT_EDGE_ACTION: Record<PrintMethod, string> = {
  dtf: "In thử 1 cái. Viền bị cứng hoặc lộ trắng thì báo cửa hàng sửa hình, hoặc nhờ cửa hàng gửi file kiểu In DTG.",
  dtg: "In thử 1 cái và so với ảnh mẫu.",
  screen: "Phải tạo hạt tram cho các chỗ mờ trước khi chụp khuôn. Không làm được thì nhờ cửa hàng gửi file kiểu In DTF hoặc In DTG.",
  sublimation: "In thử 1 cái và so với ảnh mẫu.",
  vinyl: "Decal không cắt được chỗ mờ. Báo cửa hàng sửa hình, hoặc nhờ cửa hàng gửi file kiểu In DTF.",
}

export function describeWarning(code: WarningCode, value: number | null, ctx: WarningContext): SpecWarning {
  const method = METHOD_LABEL[ctx.method]
  const text = (problem: string, action: string): SpecWarning => ({ code, value, problem, action })

  switch (code) {
    case "order_canceled":
      return text("ĐƠN ĐÃ HUỶ.", "Không in. Hỏi lại cửa hàng.")
    case "unpaid":
      return text("CHƯA NHẬN TIỀN.", "Khách chưa chuyển khoản đủ. Đừng in cho đến khi cửa hàng báo đã nhận tiền.")
    case "empty":
      return text("File thiết kế trống, không có hình nào để in.", "Không in. Báo cửa hàng hỏi lại khách.")
    case "thin_lines":
      return text(
        `Có nét ${value === null ? "rất mảnh" : `chỉ mảnh ${decimal(value)} mm`}, trong khi ${method} cần nét từ ${decimal(ctx.minLineMm)} mm trở lên.`,
        "In thử 1 cái. Nét bị đứt hoặc bong thì báo cửa hàng nhờ khách làm nét đậm hơn."
      )
    case "soft_edges":
      return text("Hình có chỗ mờ dần hoặc trong mờ (bóng đổ, viền nhoè).", SOFT_EDGE_ACTION[ctx.method])
    case "too_many_colors": {
      // Also sent when nothing was over the limit but two shades were close enough to be taken for one ink
      const most = ctx.maxColors === null ? null : Math.min(ctx.maxColors, MOST_INKS)
      const over = value !== null && (most === null || value > most)
      const problem = over
        ? `Hình có ${decimal(value)} màu${most === null ? "" : `, mức tối đa là ${most} màu`}. Các màu gần giống nhau đã được gộp lại.`
        : "Hình có những màu gần giống nhau, đã được gộp lại thành một màu mực."
      return text(problem, "So file ghép màu với ảnh mẫu. Màu lệch nhiều thì nhờ cửa hàng gửi file kiểu In DTF.")
    }
    case "dark_garment":
      return text(
        `Vải có màu mà ${method} không có mực trắng: hình sẽ chìm hoặc sai màu.`,
        "Đừng in kiểu này. Nhờ cửa hàng gửi file kiểu In DTF, hoặc hỏi khách đổi sang vải trắng."
      )
    case "size_mismatch":
      return text(
        `Độ phân giải thật của file khách${value === null ? "" : ` là ${decimal(value)} DPI`}, khác mức ${ctx.dpi === null ? "" : `${decimal(ctx.dpi)} DPI `}ghi trong đơn. Cỡ in vẫn đúng như phiếu này.`,
        "So hình với ảnh mẫu. Hình bị mờ hoặc bị méo thì báo cửa hàng trước khi in."
      )
    case "not_processed":
      return text(
        "Máy chủ xử lý file in không chạy được, nên gói này chỉ có file gốc của khách và chưa đo được cỡ hình.",
        "Cửa hàng chờ ít phút rồi tải lại gói này. Đừng tự đoán kích thước để in."
      )
    case "artwork_refused":
      return text(
        "File thiết kế bị hỏng, quá lớn, quá nhỏ hoặc có quá nhiều chi tiết li ti nên không tách được file in. Gói này chỉ có file gốc của khách và chưa đo được cỡ hình.",
        "Cửa hàng thử tải gói theo kiểu In DTF. Vẫn không được thì mở file gốc kiểm tra và hỏi lại khách."
      )
    case "not_sharpened":
      return text(
        "Chưa làm nét được ảnh AI trong hình, nên in khổ lớn sẽ hơi mờ.",
        "Cửa hàng chờ ít phút rồi tải lại gói này. Vẫn còn báo thì in thử 1 cái và so với ảnh mẫu."
      )
    case "outline_soft":
      return text(
        "Ảnh AI đã được làm nét bên trong, nhưng viền của nó nằm chồng với hình khác nên có thể còn hơi mờ.",
        "In thử 1 cái và so viền ảnh với ảnh mẫu. Tải lại gói này không làm viền nét hơn."
      )
    case "lettering_unsure":
      return text(
        "Ảnh AI đã được làm nét, nhưng chữ hay hình có màu gần trùng với ảnh nằm dưới có thể bị mất nét.",
        "So file in với ảnh mẫu, nhìn kỹ chỗ chữ đè lên ảnh. Thiếu nét thì báo cửa hàng trước khi in."
      )
    case "scene_unreadable":
      return text(
        "Không đọc được bản thiết kế gốc, nên không kiểm tra được hình có ảnh nào cần làm nét trước khi in không.",
        "Cửa hàng tải lại gói này. Vẫn còn báo thì xem file in có chỗ nào mờ không, rồi in thử 1 cái."
      )
    case "no_placement":
      return text("Đơn này không lưu kích thước và vị trí in.", "Hỏi cửa hàng hình rộng bao nhiêu cm và đặt ở đâu.")
    case "off_slot":
      return text(
        `Hình lệch${value === null ? "" : ` ${decimal(value)} mm`} so với vị trí chung của nhóm áo.`,
        "Đừng in vội. Mở ảnh mẫu của các áo cùng nhóm để so, rồi hỏi cửa hàng in theo phiếu này hay canh lại cho bằng cả nhóm."
      )
    case "no_collar":
      return text(
        "Không biết cổ áo sâu bao nhiêu, nên vị trí được đo từ điểm cao nhất của vai (chỗ vai giáp cổ).",
        "Trải phẳng áo, đo từ điểm đó thẳng xuống."
      )
    case "no_size":
      return text("Đơn không ghi size.", "Hỏi cửa hàng trước khi lấy phôi.")
    case "no_color":
      return text("Đơn không ghi màu vải.", "Hỏi cửa hàng trước khi lấy phôi.")
    case "underbase_unknown":
      return text("Đơn không ghi có cần lót trắng không.", "Vải trắng thì bỏ lớp lót; vải màu khác thì in cả lớp lót.")
    case "no_proof":
      return text("Không có ảnh mẫu để đối chiếu.", "Mở file in để xem hình. Không chắc thì hỏi cửa hàng.")
  }
}
