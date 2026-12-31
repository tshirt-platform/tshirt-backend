import { parsePrintConfig, printSetupProblems, toGarmentMeasurements } from "@tshirt-platform/shared"
import { backfilled } from "../../../src/scripts/backfill-config"
import { PRODUCTS, buildPrintConfig } from "../../../src/scripts/seed-data"

const def = (handle: string) => PRODUCTS.find((p) => p.handle === handle)!
const old = (handle: string) => ({ ...buildPrintConfig(def(handle)), print: undefined })

describe("backfilling print_config", () => {
  it("fills in a product that has nothing", () => {
    expect(backfilled(undefined, def("polo"))).toEqual(buildPrintConfig(def("polo")))
  })

  it.each(PRODUCTS.map((p) => p.handle))("gives %s its frames once, then leaves it alone", (handle) => {
    const next = backfilled(old(handle), def(handle))
    expect(next?.print).toEqual(buildPrintConfig(def(handle)).print)
    expect(backfilled(next, def(handle))).toBeNull()
  })

  it("never replaces a setup, photos or measurements of an admin", () => {
    const mine = buildPrintConfig(def("tshirt-basic"))
    mine.print!.frames = { front: { width_mm: 100, height_mm: 100, top_mm: 50, offset_x_mm: 0 } }
    expect(backfilled(mine, def("tshirt-basic"))).toBeNull()

    const small = { ...old("tshirt-basic"), mockups: { front: ["mine"] }, size_chart: [{ size: "S", shoulder: 38, chest: 80, length: 60 }] }
    const next = backfilled(small, def("tshirt-basic"))!
    expect(next.mockups).toEqual(small.mockups)
    expect(next.size_chart).toEqual(small.size_chart)
    expect(printSetupProblems(toGarmentMeasurements(next), next.print!)).toEqual([])
    expect(next.print!.frames.front!.width_mm).toBeLessThan(350)
  })

  it("follows the type an admin chose, and leaves a broken config to a person", () => {
    const bag = { ...old("tote"), shirt_type: "tote" as const }
    const next = backfilled(bag, def("tshirt-basic"))!
    expect(next.shirt_type).toBe("tote")
    expect(next.mockups ?? {}).toEqual({})
    expect(parsePrintConfig(next)).not.toBeNull()
    expect(backfilled({ size_chart: [] }, def("tote"))).toBeNull()
  })
})
