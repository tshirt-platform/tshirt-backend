import { ArtworkRefusedError, requestPrintFiles, readPrintFiles } from "../../../../src/modules/print-order/render-files"
import { strFromU8 } from "fflate"
import { renderZip, report } from "./fixtures"

const request = {
  method: "dtf" as const, dpi: 300, frame_mm: { width: 350, height: 500 }, garment_hex: null, underbase: true,
  min_line_mm: 0.5, max_colors: null, name: "1001-1-L-BLK01-front",
}

describe("readPrintFiles", () => {
  it("returns the listed files", () => {
    const { files, report: read } = readPrintFiles(renderZip())
    expect(read).toEqual(report)
    expect(strFromU8(files["1001-1-L-BLK01-front.png"])).toBe("INK")
  })

  it("refuses an answer with a file missing", () => {
    expect(() => readPrintFiles(renderZip(report, {}))).toThrow("did not send it")
  })

  it.each(["../evil.png", "a/b.png", "<b>.png", ".png"])("refuses the file name %s", (name) => {
    const bad = { ...report, files: [{ name, kind: "artwork", color_hex: null }] }
    expect(() => readPrintFiles(renderZip(bad, { [name]: "x" }))).toThrow()
  })

  it("refuses a report with an impossible size", () => {
    expect(() => readPrintFiles(renderZip({ ...report, ink_mm: { x: 0, y: 0, width: -1, height: 5 } }))).toThrow()
  })
})

describe("requestPrintFiles", () => {
  const fetchMock = jest.spyOn(globalThis, "fetch")
  const env = { ...process.env }
  afterEach(() => {
    process.env = { ...env }
    fetchMock.mockReset()
  })
  afterAll(() => fetchMock.mockRestore())

  it("sends the artwork and the job, with the key", async () => {
    process.env.RENDER_SERVICE_URL = "http://render:8001/"
    process.env.RENDER_API_KEY = "k"
    fetchMock.mockResolvedValue(new Response(new Uint8Array(renderZip())))
    await requestPrintFiles(new Uint8Array([1, 2, 3]), request)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("http://render:8001/print-files")
    expect(init?.headers).toEqual({ "X-Api-Key": "k" })
    const form = init?.body as FormData
    expect(JSON.parse(String(form.get("job")))).toEqual(request)
    expect((form.get("artwork") as Blob).size).toBe(3)
  })

  it.each([[422, true], [413, true], [401, false], [404, false], [500, false]])(
    "tells a refused artwork from a broken renderer: %d", async (status, refused) => {
      fetchMock.mockResolvedValue(new Response("nope", { status }))
      const error = await requestPrintFiles(new Uint8Array(1), request).catch((e: unknown) => e)
      expect(error).toMatchObject({ message: expect.stringContaining(`answered ${status}`) })
      expect(error instanceof ArtworkRefusedError).toBe(refused)
    }
  )
})
