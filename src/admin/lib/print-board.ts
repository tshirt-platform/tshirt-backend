import type { DesignSide, PrintJobStatus, PrintMethod } from "@tshirt-platform/shared"
import type { BoardPage } from "../../lib/print-board/load"
import type { BoardItem, BoardJob, BoardOrder } from "../../lib/print-board/view"
import { call, json, SIDE_LABEL } from "./api"

export type { BoardItem, BoardJob, BoardOrder, BoardPage }

export const PAGE_SIZE = 20

export type NextStep = { to: PrintJobStatus; label: string; done: string }

/** The one thing to do next at each step; none once delivered or cancelled */
export const NEXT_STEP: Partial<Record<PrintJobStatus, NextStep>> = {
  pending: { to: "proof_approved", label: "Duyệt bản in", done: "đã duyệt bản in" },
  proof_approved: { to: "processing", label: "Bắt đầu in", done: "đang in" },
  processing: { to: "shipped", label: "Giao cho vận chuyển", done: "đã giao cho vận chuyển" },
  shipped: { to: "delivered", label: "Đã giao xong", done: "đã giao xong" },
}

const CANCELLABLE: PrintJobStatus[] = ["pending", "proof_approved", "processing"]

/** Nothing may have left the shop yet */
export function canCancel(jobs: BoardJob[]): boolean {
  const live = jobs.filter((j) => j.status !== "cancelled")
  return live.length > 0 && live.every((j) => CANCELLABLE.includes(j.status))
}

export const sideLabel = (side: DesignSide | null) => (side ? SIDE_LABEL[side] : "Bản in")

export async function fetchBoard(filter: { status: string; q: string; page: number }): Promise<BoardPage> {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String((filter.page - 1) * PAGE_SIZE) })
  if (filter.status) params.set("status", filter.status)
  if (filter.q) params.set("q", filter.q)
  return (await call(`/admin/print-board?${params}`)).json()
}

export async function fetchBoardOrder(orderId: string): Promise<BoardOrder> {
  return (await (await call(`/admin/print-board/${orderId}`)).json()).order
}

export async function moveOrder(orderId: string, status: PrintJobStatus, trackingNumber?: string): Promise<BoardOrder> {
  const body = { status, ...(trackingNumber ? { tracking_number: trackingNumber } : {}) }
  return (await (await call(`/admin/print-board/${orderId}`, json("POST", body))).json()).order
}

/** An empty number clears it */
export async function saveTracking(orderId: string, trackingNumber: string): Promise<void> {
  await call(`/admin/print-board/${orderId}/tracking`, json("PUT", { tracking_number: trackingNumber }))
}

/** `total` is everything received for the order so far, as the admin saw it at the bank */
export async function confirmReceived(orderId: string, total: number, note: string): Promise<void> {
  await call(`/admin/print-board/${orderId}/payment`, json("POST", { action: "received", total, note }))
}

export async function confirmReturned(orderId: string, amount: number, note: string): Promise<void> {
  await call(`/admin/print-board/${orderId}/payment`, json("POST", { action: "returned", amount, note }))
}

export const DOWNLOAD_ERRORS: Record<number, string> = {
  404: "Không tìm thấy bản in này. Hãy tải lại trang.",
  422: "File thiết kế nằm ở địa chỉ chưa được phép tải. Người quản trị kỹ thuật cần thêm địa chỉ đó vào DESIGN_FILE_ORIGINS.",
  502: "Không lấy được file thiết kế từ kho lưu trữ. Hãy thử lại sau ít phút.",
}

export type Downloaded = {
  /** How many things the work order says to look at first */
  warnings: number
  /** False when the print files could not be made and the zip holds the customer's own file */
  processed: boolean
}

export function saveBlob(file: Blob, name: string): void {
  const url = URL.createObjectURL(file)
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  // The browser reads the blob after the click returns
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Saves the zip for the print shop, made for the way of printing that is asked for */
export async function downloadPackage(jobId: string, method: PrintMethod): Promise<Downloaded> {
  const res = await fetch(`/admin/print-orders/${jobId}/package?method=${method}`, { credentials: "include" })
  if (!res.ok) throw new Error(DOWNLOAD_ERRORS[res.status] ?? `Không tải được file in (${res.status})`)

  const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1]
  saveBlob(await res.blob(), name ?? "file-in.zip")
  return {
    warnings: Number(res.headers.get("X-Package-Warnings") ?? 0),
    processed: res.headers.get("X-Package-Files") === "processed",
  }
}

export const formatMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency }).format(amount)

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso))
