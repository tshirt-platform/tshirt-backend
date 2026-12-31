/** Banks SePay can report from, from https://vietqr.app/banks.json (entries with `supported`), read on 31/12/2026 */
export const BANKS: { id: string; name: string; bin: string }[] = [
  { id: "ABBANK", name: "TMCP An Bình", bin: "970425" },
  { id: "ACB", name: "TMCP Á Châu", bin: "970416" },
  { id: "Agribank", name: "Nông nghiệp và Phát triển Nông thôn Việt Nam", bin: "970405" },
  { id: "BacABank", name: "TMCP Bắc Á", bin: "970409" },
  { id: "BIDV", name: "TMCP Đầu tư và Phát triển Việt Nam", bin: "970418" },
  { id: "Eximbank", name: "TMCP Xuất Nhập khẩu Việt Nam", bin: "970431" },
  { id: "HDBank", name: "TMCP Phát triển Thành phố Hồ Chí Minh", bin: "970437" },
  { id: "KienLongBank", name: "TMCP Kiên Long", bin: "970452" },
  { id: "LienVietPostBank", name: "TMCP Lộc Phát Việt Nam", bin: "970449" },
  { id: "MBBank", name: "TMCP Quân đội", bin: "970422" },
  { id: "MSB", name: "Ngân hàng TMCP Hàng Hải Việt Nam", bin: "970426" },
  { id: "OCB", name: "TMCP Phương Đông", bin: "970448" },
  { id: "PublicBank", name: "TNHH MTV Public Việt Nam", bin: "970439" },
  { id: "Sacombank", name: "TMCP Sài Gòn Tài Lộc", bin: "970403" },
  { id: "SeABank", name: "Ngân hàng TMCP Đông Nam Á", bin: "970440" },
  { id: "ShinhanBank", name: "TNHH MTV Shinhan Việt Nam", bin: "970424" },
  { id: "Techcombank", name: "TMCP Kỹ thương Việt Nam", bin: "970407" },
  { id: "TPBank", name: "TMCP Tiên Phong", bin: "970423" },
  { id: "VIB", name: "Ngân hàng TMCP Quốc tế Việt Nam", bin: "970441" },
  { id: "VietCapitalBank", name: "Ngân hàng TMCP Bản Việt", bin: "970454" },
  { id: "Vietcombank", name: "Ngân hàng TMCP Ngoại Thương Việt Nam", bin: "970436" },
  { id: "VietinBank", name: "TMCP Công thương Việt Nam", bin: "970415" },
  { id: "VPBank", name: "TMCP Việt Nam Thịnh Vượng", bin: "970432" },
]

export const isBank = (id: string): boolean => BANKS.some((b) => b.id === id)

/** Banks where SePay only sees transfers made to a virtual account */
const NEED_VIRTUAL_ACCOUNT = new Set(["OCB", "KienLongBank", "MSB", "BIDV"])

/** Official virtual accounts are as long as real ones */
const SHORTEST_ACCOUNT = 6

/** What a shop has to know about its bank before money is recognised, in the admin's language */
export function bankAdvice(bank: string, virtualAccount: string, memoWords: string): string | null {
  if (virtualAccount && (/^TKP/i.test(virtualAccount) || virtualAccount.length < SHORTEST_ACCOUNT)) {
    return `“${virtualAccount}” giống mã phụ ghi trong nội dung (loại VA theo nội dung) hơn là một số tài khoản, khách sẽ không chuyển được. Để trống ô số tài khoản ảo và ghi mã đó vào ô “Chữ cố định trong nội dung”, ví dụ TKP001.`
  }
  if (NEED_VIRTUAL_ACCOUNT.has(bank) && !virtualAccount && !/\bTKP/i.test(memoWords)) {
    return bank === "BIDV"
      ? "BIDV cá nhân và hộ kinh doanh cần số tài khoản ảo (VA) thì SePay mới báo được tiền về. Tài khoản doanh nghiệp thì không bắt buộc."
      : `${bank} bắt buộc dùng số tài khoản ảo (VA) thì SePay mới báo được tiền về. Tạo VA trên my.sepay.vn rồi điền vào đây.`
  }
  if (bank === "VietinBank" && !/\bSEVQR\b/i.test(memoWords)) {
    return "VietinBank cá nhân và hộ kinh doanh cần chữ SEVQR trong nội dung chuyển khoản. Điền SEVQR vào ô “Chữ cố định trong nội dung”."
  }
  return null
}
