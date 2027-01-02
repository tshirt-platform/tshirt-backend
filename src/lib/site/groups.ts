import { z } from "zod"
import { designSchema } from "./design"
import { color, flag, maybeHref, maybeHttps, moment, picture, siteHref, whole, words } from "./fields"
import { HEADING_FONTS } from "./fonts"
import { MAX_FOOTER, MAX_HEADER } from "./limits"
import { sectionsSchema } from "./sections"

const link = z.object({ label: words("chữ trong menu", 40, { required: true }), href: siteHref("menu") })

const PHONE = /^\+?[\d .()-]{6,24}$/

/**
 * What the shop edits, in groups that are saved apart: each is one row of shop-settings, so two people working on
 * different parts never undo each other's work.
 */
export const GROUPS = {
  brand: z.object({
    name: words("tên cửa hàng", 60, { required: true }),
    tagline: words("câu giới thiệu ngắn", 160),
    logo_url: picture("logo"),
    favicon_url: picture("biểu tượng trên tab"),
    share_image_url: picture("ảnh khi chia sẻ"),
    colors: z.object({
      ink: color("màu chữ chính"), accent: color("màu nhấn"), leaf: color("màu phần quy trình in"), sun: color("màu phần giá"), background: color("màu nền"),
    }, { required_error: "Thiếu màu." }),
    heading_font: z.string({ required_error: "Hãy chọn phông tiêu đề." }).refine((id) => HEADING_FONTS.some((f) => f.id === id), "Hãy chọn phông trong danh sách."),
  }),
  seo: z.object({ title: words("tiêu đề trên Google", 120, { required: true }), description: words("mô tả trên Google", 300) }),
  status: z.object({ open: flag("mở bán"), notice: words("lời nhắn cho khách", 300, { lines: true }) }),
  /** The bar above every page */
  announcement: z
    .object({
      on: flag("băng báo"), text: words("chữ trên băng", 160), link_label: words("chữ của link", 40), link_href: maybeHref("link"),
      starts_at: moment("Ngày bắt đầu"), ends_at: moment("Ngày kết thúc"),
    })
    .refine((a) => !a.on || a.text !== "", "Hãy viết chữ trên băng trước khi bật.")
    .refine((a) => (a.link_label === "") === (a.link_href === ""), "Link cần cả chữ lẫn nơi dẫn tới. Để trống cả hai nếu không cần link.")
    .refine((a) => !a.starts_at || !a.ends_at || Date.parse(a.starts_at) < Date.parse(a.ends_at), "Ngày kết thúc phải sau ngày bắt đầu."),
  delivery: z.object({
    promised: z
      .object({ min_days: whole("Số ngày giao sớm nhất", 0, 60), max_days: whole("Số ngày giao muộn nhất", 0, 60) })
      .refine((d) => d.min_days <= d.max_days && d.max_days > 0, "Số ngày giao muộn nhất phải từ 1 và không nhỏ hơn số ngày sớm nhất.")
      .nullable(),
  }),
  /** What a customer may put in one line of the cart, and how much the product list shows at a time */
  selling: z.object({
    max_quantity: whole("Số lượng tối đa", 1, 10_000),
    per_page: whole("Số sản phẩm mỗi trang", 4, 60),
    second_side_fee: whole("Tiền in mặt thứ hai", 0, 10_000_000),
    name_fee: whole("Tiền in tên và số", 0, 10_000_000),
    max_group: whole("Số lượng tối đa của một nhóm", 2, 500),
    // 0 lets every group pay on delivery
    group_deposit_from: whole("Số lượng phải trả trước", 0, 10_000),
  }),
  contact: z.object({
    phone: words("số điện thoại", 24).refine((v) => v === "" || PHONE.test(v), "Số điện thoại không hợp lệ."),
    email: words("email", 120).refine((v) => v === "" || /^[\w.+-]{1,64}@[\w-]+(\.[\w-]+)+$/.test(v), "Email không hợp lệ."),
    zalo: words("Zalo", 200).refine((v) => v === "" || PHONE.test(v) || v.startsWith("https://zalo.me/"), "Zalo phải là số điện thoại hoặc link https://zalo.me/…"),
    facebook: maybeHttps("Facebook"),
    instagram: maybeHttps("Instagram"),
    tiktok: maybeHttps("TikTok"),
    address: words("địa chỉ", 300),
    hours: words("giờ làm việc", 200),
    company: words("tên công ty hoặc hộ kinh doanh", 200),
    tax_code: words("mã số thuế", 20).refine((v) => v === "" || /^[\d-]{8,20}$/.test(v), "Mã số thuế chỉ gồm số và dấu gạch ngang."),
  }),
  menus: z.object({
    header: z.array(link, { required_error: "Thiếu menu đầu trang." }).max(MAX_HEADER, `Menu đầu trang có tối đa ${MAX_HEADER} mục.`),
    footer: z.array(link, { required_error: "Thiếu menu cuối trang." }).max(MAX_FOOTER, `Menu cuối trang có tối đa ${MAX_FOOTER} mục.`),
  }),
  home: z.object({ sections: sectionsSchema }),
  design: designSchema,
} as const

export type GroupName = keyof typeof GROUPS
export type SiteGroups = { [G in GroupName]: z.infer<(typeof GROUPS)[G]> }
export const GROUP_NAMES = Object.keys(GROUPS) as GroupName[]
export const isGroup = (name: string): name is GroupName => Object.prototype.hasOwnProperty.call(GROUPS, name)
