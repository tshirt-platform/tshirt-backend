import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { OutdatedError } from "../../../../lib/outdated"
import { isGroup } from "../../../../lib/site/groups"
import { keyOf, loadSite, settingsOf } from "../../../../lib/site/load"
import { firstMessage } from "../../print-board/validators"
import { answerOutdated } from "../helpers"
import { groupSchema } from "../validators"

/** Replaces one group: brand, seo, status, announcement, delivery, selling, contact, menus, home or design. The others are not touched */
export async function PUT(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const { group } = req.params
  if (!isGroup(group)) {
    res.status(404).json({ message: "Không có phần cài đặt này." })
    return
  }
  const body = groupSchema(group).safeParse(req.body ?? {})
  if (!body.success) {
    res.status(400).json({ message: firstMessage(body.error) })
    return
  }
  try {
    await settingsOf(req.scope).change(keyOf(group), (_, version) => {
      if (version !== body.data.version) throw new OutdatedError()
      return body.data.value
    })
  } catch (e) {
    return answerOutdated(res, e)
  }
  const { groups, versions } = await loadSite(req.scope)
  res.json({ value: groups[group], version: versions[group] })
}
