import { strFromU8, strToU8, unzipSync, zipSync } from "fflate"
import { jobsToFetch, readUnit, zipOrder, type Finished } from "../../../src/admin/lib/order-package"
import type { BoardItem, BoardOrder } from "../../../src/admin/lib/print-board"
import { clothList, listCsv, piecesOf, summaryHtml, tagsHtml } from "../../../src/lib/print-board/order-sheets"

const group = (no: number, member: string, more: object = {}) =>
  ({ id: "g", kind: "pictures" as const, label: "Nhà <mình>", no, member, print_name: null, print_number: null, group_no: 1, of: 3, ...more })
const item = (id: string, more: Partial<BoardItem> = {}): BoardItem => ({ id, title: "Áo thun", quantity: 1, size: "M", color: "Trắng", group: null, ...more })
const job = (id: string, itemId: string, same_as = id, status = "pending") =>
  ({ id, order_item_id: itemId, side: "front", method: "dtf", status, preview_url: null, tracking_number: null, same_as }) as BoardOrder["jobs"][number]

const order = {
  display_id: 1001, status: "pending",
  items: [
    item("alone", { quantity: 2 }), item("dad", { size: "L", group: group(1, "Bố") }),
    item("mum", { group: group(3, "=Mẹ", { print_number: "07" }) }), item("off", { group: group(2, "Bé") }),
  ],
  jobs: [job("j1", "alone"), job("j2", "dad"), job("j3", "mum", "j2"), job("j4", "off", "j4", "cancelled")],
} as unknown as BoardOrder

const packageOf = (name: string, warnings: unknown[] = []) => zipSync({
  [`${name}_artwork.png`]: strToU8("INK"), "proof-front.jpg": strToU8("PROOF"), "workorder.html": strToU8("<p>sheet</p>"),
  "spec.json": strToU8(JSON.stringify({
    job_id: "x", warnings, proof_file: "proof-front.jpg",
    prints: [{ side: "front", files: [{ name: `${name}_artwork.png` }], print_size_mm: { width: 240, height: 320 }, placement: { below_collar_mm: 60 } }],
  })),
})
const units = async (): Promise<Finished> => new Map([
  ["j1", await readUnit(packageOf("1001-1-M-TRANG-front"), true)], ["j2", await readUnit(packageOf("1001-N1-01-TRANG-front", [{}]), true)],
])

describe("the files of a whole order", () => {
  it("are asked for once for all pieces printed from the same file", () => {
    expect(jobsToFetch(order).map((j) => j.id)).toEqual(["j1", "j2"])
  })

  it("lie in one zip by kind, with the sheets to count by", async () => {
    const files = unzipSync(new Uint8Array(await (await zipOrder(order, await units())).arrayBuffer()))
    expect(Object.keys(files).sort()).toEqual([
      "BANG-TONG.html", "TEM.html", "danh-sach.csv",
      "file-in/1001-1-M-TRANG-front_artwork.png", "file-in/1001-N1-01-TRANG-front_artwork.png",
      "mau/1001-1-M-TRANG-front.jpg", "mau/1001-N1-01-TRANG-front.jpg",
      "phieu/1001-1-M-TRANG-front.html", "phieu/1001-N1-01-TRANG-front.html",
    ])
    expect(strFromU8(files["file-in/1001-N1-01-TRANG-front_artwork.png"])).toBe("INK")
  })
})

describe("the sheets", () => {
  it("list every piece that is made, group first, and leave out what was cancelled", async () => {
    const prints = await units()
    expect(piecesOf(order, prints).map((p) => p.item.id)).toEqual(["alone", "dad", "mum"])
    expect(clothList(piecesOf(order, prints))).toEqual(["Áo thun, Trắng: M ×3 · L ×1"])
    const html = summaryHtml(order, prints)
    expect(html).toContain("Đơn 1001 · 4 cái")
    expect(html.indexOf("Nhóm 1 (Nhà &lt;mình&gt;) · 2 cái")).toBeLessThan(html.indexOf("Món lẻ · 2 cái"))
    expect(html).toContain("24 cm × 32 cm, cách cổ <b>6 cm</b>")
    expect(html).not.toContain("<mình>")
    expect(summaryHtml({ ...order, status: "waiting_payment" }, prints)).toContain("CHƯA NHẬN TIỀN")
  })

  it("say when something in the order was never printed, and not when it was cancelled", async () => {
    const prints = await units()
    expect(summaryHtml(order, prints)).not.toContain("CHƯA ĐỦ ĐƠN")
    const html = summaryHtml({ ...order, items: [...order.items, item("polo", { title: "Polo <b>", quantity: 2 }), item("gone", { quantity: 0 })] }, prints)
    expect(html).toContain("CHƯA ĐỦ ĐƠN: Polo &lt;b&gt; ×2 không có lệnh in")
  })

  it("say nothing is missing where old jobs do not tell which item they are of", async () => {
    const old = { ...order, jobs: [{ ...job("j1", "alone"), order_item_id: null }] }
    expect(summaryHtml(old, await units())).not.toContain("CHƯA ĐỦ ĐƠN")
  })

  it("have a tag for every single piece", async () => {
    const html = tagsHtml(order, await units())
    expect(html.match(/class="tag"/g)).toHaveLength(4)
    expect(html).toContain("<b>N1-3</b>")
    expect(html).toContain("Túi 4/4")
  })

  it("give a spreadsheet no formula from a customer, and keep the zero of a number", async () => {
    const csv = listCsv(order, await units())
    expect(csv).toContain("'=Mẹ")
    expect(csv).toContain('"=""07"""')
    expect(csv.startsWith("\uFEFFNhóm,Số,")).toBe(true)
  })
})
