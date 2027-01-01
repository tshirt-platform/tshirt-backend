import { z } from "zod"
import { SITE_DEFAULTS } from "../../../lib/site/defaults"
import { GROUPS, type GroupName } from "../../../lib/site/groups"
import { MAX_TEXT } from "../../../lib/site/texts"
import { TEXT_KEY } from "../../../lib/site/texts-catalog"

const version = z.string({ required_error: "Thiếu phiên bản đang sửa." }).max(40).nullable()

/** A field nobody reads is a mistake of whoever sent it. The defaults have every field there is */
const knownFields = (group: GroupName) =>
  z.unknown().superRefine((value, ctx) => {
    const strange = Object.keys(Object(value)).some((name) => !Object.keys(SITE_DEFAULTS[group]).includes(name))
    if (strange) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Có trường lạ." })
  })

/** `version` is the one the form was filled from: someone else's save in between is then noticed */
export const groupSchema = (group: GroupName) => z.object({ value: knownFields(group).pipe(GROUPS[group]), version }).strict("Có trường lạ.")

/** Null goes back to the default */
export const textsSchema = z.object({
  changes: z
    .record(z.string().regex(TEXT_KEY, "Mã chữ không hợp lệ."), z.string().trim().max(MAX_TEXT, `Chữ dài tối đa ${MAX_TEXT} ký tự.`).nullable(), { required_error: "Thiếu chữ cần lưu." })
    .refine((c) => Object.keys(c).length <= 500, "Lưu tối đa 500 chữ một lần."),
}).strict("Có trường lạ.")
