import { writeOrderNumber, type ShopBrand } from "../shop-brand"
import { adminOrderLink, orderLink, paymentLink } from "./addresses"
import { KIND_INFO, type Kind } from "./kinds"
import { layoutHtml, layoutText, lookOf } from "./layout"
import { toHtml, toSubject, toText, type Filled } from "./markdown"
import { PLACEHOLDERS, type Placeholder } from "./placeholders"

export interface Composed {
  subject: string
  html: string
  text: string
}

export function compose(template: { subject: string; body: string }, filled: Filled, brand: ShopBrand, store: string): Composed {
  const all: Filled = { ...filled, values: { ...filled.values, ten_cua_hang: brand.name } }
  const subject = toSubject(template.subject, all) || brand.name
  return {
    subject,
    html: layoutHtml(brand, store, subject, toHtml(template.body, all, store, lookOf(brand))),
    text: layoutText(brand, toText(template.body, all, store)),
  }
}

/** An order that does not exist, for the preview and the trial email */
export function sampleOrder(store: string, kind: Kind, brand: ShopBrand): Filled {
  const values = Object.fromEntries(Object.entries(PLACEHOLDERS).map(([k, v]) => [k, v.sample])) as Record<Placeholder, string>
  const id = "order_01VIDU0000000000000000000"
  const forReader = KIND_INFO[kind].to === "shop" ? { cach_tra_tien: values.cach_tra_tien.replace("Bạn", "Khách") } : { ma_don: writeOrderNumber(brand, 128) }
  return {
    values: { ...values, ...forReader, link_don: orderLink(store, 128), link_chuyen_khoan: paymentLink(store, id), link_quan_tri: adminOrderLink(id) },
    items: [
      { title: "Áo thun cổ tròn", detail: "Size L, Trắng, 1 cái" },
      { title: "Áo thun cổ tròn", detail: "Size M, Đen, 1 cái" },
    ],
  }
}
