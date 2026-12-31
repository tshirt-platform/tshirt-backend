import type { PhotoCheck } from "./api"

type Words = { name: string; good: string; trouble: string }

/** What each measurement means to the person choosing photos, and what they can do about it */
const WORDS: Record<string, Words> = {
  pixels: {
    name: "Độ nét ngực áo",
    good: "Ngực áo đủ to để hình in nét.",
    trouble: "Áo chiếm quá ít trong ảnh nên hình in bị nhòe, nhìn như dán lên. Cắt ảnh gốc sát người hơn rồi tải lại, hoặc chọn ảnh chụp gần hơn.",
  },
  folds: {
    name: "Nếp vải",
    good: "Có nếp để hình in uốn theo.",
    trouble: "Ngực áo phẳng lì, hình in không có nếp nào để bám theo. Chọn ảnh có ánh sáng xiên, thấy nếp vải.",
  },
  crumpled: {
    name: "Độ nhăn",
    good: "Không nhăn quá mức.",
    trouble: "Vải nhăn quá nhiều, chữ sẽ bị bẻ vụn. Chọn ảnh áo phẳng phiu hơn.",
  },
  shadows: {
    name: "Vùng tối",
    good: "Vùng tối còn chi tiết vải.",
    trouble: "Nhiều chỗ đen kịt, mất hết chi tiết vải. Chọn ảnh sáng hơn hoặc kéo sáng vùng tối từ file gốc.",
  },
  highlights: {
    name: "Vùng sáng",
    good: "Vùng sáng không bị cháy.",
    trouble: "Nhiều chỗ cháy trắng, mất nếp vải. Chọn ảnh chụp ít sáng hơn.",
  },
  turned: {
    name: "Góc đứng",
    good: "Người đứng gần chính diện.",
    trouble: "Người xoay nghiêng nhiều, nửa hình phía xa sẽ bị ép hẹp. Kiểm tra lại lưới in, hoặc chọn ảnh chính diện hơn.",
  },
  covered: {
    name: "Che ngực",
    good: "Tóc và tay không che chỗ in.",
    trouble: "Tóc hoặc tay che chỗ in. Chọn ảnh khác, hoặc sửa vùng cắt nếu máy nhận nhầm.",
  },
}

export const CHECK_COUNT = Object.keys(WORDS).length

export type CheckLine = { code: string; level: PhotoCheck["level"]; name: string; advice: string }

const ORDER = { bad: 0, weak: 1, good: 2 }

/** Worst first. A measurement this version has no words for is left out */
export function checkLines(checks: PhotoCheck[]): CheckLine[] {
  return checks
    .flatMap(({ code, level }) => {
      const words = WORDS[code]
      return words ? [{ code, level, name: words.name, advice: level === "good" ? words.good : words.trouble }] : []
    })
    .sort((a, b) => ORDER[a.level] - ORDER[b.level])
}
