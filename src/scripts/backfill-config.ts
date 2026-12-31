import {
  parsePrintConfig,
  printSetupProblems,
  suggestPrintSetup,
  toGarmentMeasurements,
  type PrintConfigMeta,
} from "@tshirt-platform/shared"
import { buildPrintConfig, type ProductDef } from "./seed-data"

/**
 * What a seeded product's stored print_config is still missing: all of it, the ready-made photos, or the
 * print setup. Null when nothing is, or when the stored one is broken and needs a person. Frames are worked
 * out from the measurements in the database, not from ours, and nothing that is set is replaced.
 */
export function backfilled(stored: unknown, def: ProductDef): PrintConfigMeta | null {
  const fresh = buildPrintConfig(def)
  if (!stored) return fresh
  const current = parsePrintConfig(stored)
  if (!current) return null

  const type = current.shirt_type ?? def.shirtType
  const next: PrintConfigMeta = { ...current, shirt_type: type }
  const lacksPhotos = type === "tshirt" && fresh.mockups !== undefined && Object.keys(current.mockups ?? {}).length === 0
  if (lacksPhotos) next.mockups = fresh.mockups

  if (!current.print) {
    const garment = toGarmentMeasurements(next)
    const print = suggestPrintSetup(garment)
    if (printSetupProblems(garment, print).length === 0) next.print = print
  }
  return lacksPhotos || next.print !== current.print ? next : null
}
