import { z } from "zod"
import { hasBroken } from "./characters"
import { isSiteFileUrl } from "./file-names"
import { isHttps, isSiteHref } from "./links"
import { markdownProblem } from "./markdown-check"

interface Options {
  required?: boolean
  /** More than one line is fine */
  lines?: boolean
}

export const words = (label: string, max: number, { required = false, lines = false }: Options = {}) =>
  z
    .string({ required_error: `Thiếu ${label}.`, invalid_type_error: `Phần “${label}” không hợp lệ.` })
    .trim()
    .min(required ? 1 : 0, `Thiếu ${label}.`)
    .max(max, `Phần “${label}” dài tối đa ${max} ký tự.`)
    .refine((v) => !hasBroken(v), `Phần “${label}” có ký tự lạ.`)
    .refine((v) => lines || !/[\r\n]/.test(v), `Phần “${label}” chỉ được một dòng.`)

export const flag = (label: string) => z.boolean({ required_error: `Thiếu trạng thái ${label}.`, invalid_type_error: `Trạng thái ${label} không hợp lệ.` })

export const picture = (label: string) =>
  z.string({ required_error: `Thiếu ${label}.`, invalid_type_error: `Phần “${label}” không hợp lệ.` }).refine(isSiteFileUrl, `Hãy tải ${label} lên lại.`).nullable()

const HREF = "phải bắt đầu bằng / (một trang trong cửa hàng) hoặc https://"
export const siteHref = (label: string) => words(`địa chỉ của ${label}`, 500, { required: true }).refine(isSiteHref, `Địa chỉ của ${label} ${HREF}.`)
/** Empty is fine */
export const maybeHref = (label: string) => words(`địa chỉ của ${label}`, 500).refine((v) => v === "" || isSiteHref(v), `Địa chỉ của ${label} ${HREF}.`)
export const maybeHttps = (label: string) => words(label, 300).refine((v) => v === "" || isHttps(v), `Link ${label} phải bắt đầu bằng https://.`)

export const markdown = (label: string, max: number) =>
  words(label, max, { lines: true }).superRefine((text, ctx) => {
    const problem = markdownProblem(text)
    if (problem) ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem })
  })

export const color = (label: string) =>
  z.string({ required_error: `Thiếu ${label}.`, invalid_type_error: `${label} không hợp lệ.` })
    .regex(/^#[0-9a-f]{6}$/i, `Mã của ${label} phải có dạng #rrggbb.`).transform((v) => v.toLowerCase())

/** A moment in time, or none */
export const moment = (label: string) =>
  z.string({ invalid_type_error: `${label} không hợp lệ.` }).datetime({ offset: true, message: `${label} không hợp lệ.` }).transform((v) => new Date(v).toISOString()).nullable()

export const whole = (label: string, min: number, max: number) => {
  const error = `${label} phải là số nguyên từ ${min} đến ${max}.`
  return z.number({ required_error: error, invalid_type_error: error }).int(error).min(min, error).max(max, error)
}
