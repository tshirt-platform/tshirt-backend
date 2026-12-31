import type { DesignTemplateData, DesignTemplateRow } from "../../modules/design-template/service"
import type { TemplateFields } from "../../api/admin/design-templates/validators"
import { readPicture } from "./files"
import { readImage } from "./image"

/** What is wrong with a request, in the admin's language */
export class TemplateProblem extends Error {}

type Content = Pick<DesignTemplateData, "lines" | "picture_key" | "picture_width" | "picture_height" | "thumb_key">

/** Measured from the stored file: a size sent along could be anything */
async function pictureFields(key: string): Promise<Pick<Content, "picture_key" | "picture_width" | "picture_height">> {
  const file = await readPicture(key)
  const info = file && readImage(file.bytes)
  if (!info) throw new TemplateProblem("Không tìm thấy ảnh vừa tải lên. Hãy chọn lại ảnh.")
  return { picture_key: key, picture_width: info.width, picture_height: info.height }
}

/** The part of a template that is drawn, checked against its kind. `cloth` is the one it has now */
export async function contentChange(kind: DesignTemplateRow["kind"], fields: TemplateFields, cloth?: string): Promise<Partial<Content>> {
  const { lines, picture_key, thumb_key } = fields
  if (kind === "text" ? picture_key : lines) throw new TemplateProblem("Nội dung không hợp với loại mẫu.")
  const drawn = lines !== undefined || picture_key !== undefined || (kind === "text" && fields.cloth !== undefined && fields.cloth !== cloth)
  return {
    ...(lines ? { lines: lines as unknown as DesignTemplateData["lines"] } : {}),
    ...(picture_key ? await pictureFields(picture_key) : {}),
    // A small picture of something else is worse than none
    ...(thumb_key !== undefined ? { thumb_key } : drawn ? { thumb_key: null } : {}),
  }
}

/** A new template's content. One made from another picture template shares its files, which never change */
export async function newContent(
  kind: DesignTemplateRow["kind"],
  fields: TemplateFields,
  source: DesignTemplateRow | null
): Promise<Content> {
  const lent =
    kind === "picture" && !fields.picture_key && source?.kind === "picture"
      ? { picture_key: source.picture_key, picture_width: source.picture_width, picture_height: source.picture_height, thumb_key: source.thumb_key }
      : {}
  const content = {
    lines: null,
    picture_key: null,
    picture_width: null,
    picture_height: null,
    thumb_key: null,
    ...(await contentChange(kind, fields)),
    ...lent,
  }
  if (kind === "text" ? !content.lines : !content.picture_key) {
    throw new TemplateProblem(kind === "text" ? "Mẫu chữ cần ít nhất một dòng." : "Chưa có ảnh cho mẫu này.")
  }
  return content
}
