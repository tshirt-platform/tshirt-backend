import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DisallowedFileUrlError, fetchDesignFile } from "../../../../../modules/print-order/file-fetch"
import { requestSharpen } from "../../../../../modules/print-order/drawn-pictures"
import { loadOrderContext } from "../../../../../modules/print-order/order-context"
import { placeOf, printedTogether, sizesText } from "../../../../../modules/print-order/together"
import { buildPrintPackage } from "../../../../../modules/print-order/print-package"
import { requestPrintFiles } from "../../../../../modules/print-order/render-files"
import { boardDeps } from "../../../../../lib/print-board/load"
import { holdOf } from "../../../../../lib/print-board/move"
import { packageQuerySchema } from "../../validators"

// Download everything a print shop needs for one printed side as a single zip.
// ?together=1 makes it for every piece of the order that is printed from the same file.
// ?method= makes the files for another way of printing than the order was placed for
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const query = packageQuerySchema.safeParse(req.query ?? {})
  if (!query.success) {
    res.status(400).json({ message: query.error.issues[0].message })
    return
  }
  const printOrderService = req.scope.resolve("printOrder")

  let job
  try {
    job = await printOrderService.retrievePrintJob(id)
  } catch {
    res.status(404).json({ message: `Print job ${id} not found` })
    return
  }

  try {
    const [siblings, context, hold] = await Promise.all([
      printOrderService.getByOrderId(job.order_id),
      loadOrderContext(req.scope.resolve("query"), job),
      holdOf(boardDeps(req.scope), job.order_id),
    ])
    const pieces = query.data.together ? printedTogether(siblings, job) : [job]
    const several = pieces.length > 1
    const pkg = await buildPrintPackage({
      context,
      place: placeOf(siblings, job),
      several,
      job: several ? { ...job, garment_size: sizesText(pieces), quantity: pieces.reduce((n, p) => n + (p.quantity ?? 1), 0) } : job,
      method: query.data.method,
      hold,
      fetchFile: (url) => fetchDesignFile(url),
      renderFiles: requestPrintFiles,
      sharpen: requestSharpen,
      logger: req.scope.resolve("logger"),
    })

    res.setHeader("Content-Type", "application/zip")
    res.setHeader("Content-Disposition", `attachment; filename="${pkg.fileName}"`)
    res.setHeader("X-Package-Warnings", String(pkg.warningCount))
    // "original" when the render service could not make the print files
    res.setHeader("X-Package-Files", pkg.processed ? "processed" : "original")
    res.status(200).send(Buffer.from(pkg.bytes))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    res.status(error instanceof DisallowedFileUrlError ? 422 : 502).json({ message })
  }
}
