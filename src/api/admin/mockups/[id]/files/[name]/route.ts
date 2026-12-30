import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { mockupRoute } from "../../../proxy"

const FILES = ["photo", "cloth", "plate", "maps", "front"]

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const { name } = req.params
  if (!FILES.includes(name)) {
    res.status(404).json({ message: "File not found" })
    return
  }
  await mockupRoute(`/files/${name}`, "GET")(req, res)
}
