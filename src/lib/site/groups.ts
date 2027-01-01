import { z } from "zod"
import { flag, maybeHttps, picture, siteHref, words } from "./fields"
import { HEADING_FONTS } from "./fonts"
import { MAX_FOOTER, MAX_HEADER } from "./limits"
import { sectionsSchema } from "./sections"

const color = (label: string) =>
  z.string({ required_error: `Thiếu ${label}.`, invalid_type_error: `${label} không hợp lệ.` })
    .regex(/^#[0-9a-f]{6}$/i, `Mã của ${label} phải có dạng #rrggbb.`).transform((v) => v.toLowerCase())

const link = z.object({ label: words("chữ trong menu", 40, { required: true }), href: siteHref("menu") })

const whole = (label: string, min: number, max: number) => {
  const error = `${label} phải là số nguyên từ ${min} đến ${max}.`
  return z.number({ required_error: error, invalid_type_error: error }).int(error).min(min, error).max(max, error)
}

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
  delivery: z.object({
    promised: z
      .object({ min_days: whole("Số ngày giao sớm nhất", 0, 60), max_days: whole("Số ngày giao muộn nhất", 0, 60) })
      .refine((d) => d.min_days <= d.max_days && d.max_days > 0, "Số ngày giao muộn nhất phải từ 1 và không nhỏ hơn số ngày sớm nhất.")
      .nullable(),
  }),
  /** What a customer may put in one line of the cart, and how much the product list shows at a time */
  selling: z.object({ max_quantity: whole("Số lượng tối đa", 1, 10_000), per_page: whole("Số sản phẩm mỗi trang", 4, 60) }),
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
} as const

export type GroupName = keyof typeof GROUPS
export type SiteGroups = { [G in GroupName]: z.infer<(typeof GROUPS)[G]> }
export const GROUP_NAMES = Object.keys(GROUPS) as GroupName[]
export const isGroup = (name: string): name is GroupName => Object.prototype.hasOwnProperty.call(GROUPS, name)
