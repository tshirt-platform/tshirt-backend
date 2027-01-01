import { z } from "zod"
import { GROUPS, type GroupName } from "../../../lib/site/groups"
import { MAX_TEXT } from "../../../lib/site/texts"
import { TEXT_KEY } from "../../../lib/site/texts-catalog"

const version = z.string({ required_error: "Thiếu phiên bản đang sửa." }).max(40).nullable()

/** `version` is the one the form was filled from: someone else's save in between is then noticed */
export const groupSchema = (group: GroupName) => z.object({ value: GROUPS[group].strict("Có trường lạ."), version }).strict("Có trường lạ.")

/** Null goes back to the default */
export const textsSchema = z.object({
  changes: z
    .record(z.string().regex(TEXT_KEY, "Mã chữ không hợp lệ."), z.string().trim().max(MAX_TEXT, `Chữ dài tối đa ${MAX_TEXT} ký tự.`).nullable(), { required_error: "Thiếu chữ cần lưu." })
    .refine((c) => Object.keys(c).length <= 500, "Lưu tối đa 500 chữ một lần."),
}).strict("Có trường lạ.")
