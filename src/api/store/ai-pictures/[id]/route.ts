import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { pictureJobs } from "../../../../lib/ai-pictures/deps"
import { refuse } from "../../../../lib/refusal"
import { viewJob } from "../../../../lib/ai-pictures/view"

/** How a request is doing. Its id is random and only the browser that asked knows it */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const job = await pictureJobs(req.scope).find(req.params.id)
  res.setHeader("Cache-Control", "no-store")
  if (!job) {
    refuse(res, 404, { code: "ai_job_gone", message: "Không còn lần tạo ảnh này." })
    return
  }
  res.json({ job: viewJob(job) })
}
