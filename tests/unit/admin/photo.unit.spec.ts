import { sendSize } from "../../../src/admin/lib/photo"

describe("sendSize", () => {
  it("brings a camera photo down and keeps its shape", () => {
    expect(sendSize(8256, 5504)).toEqual({ width: 3600, height: 2400 })
    expect(sendSize(9504, 14256)).toEqual({ width: 3600, height: 5400 })
  })

  it("never enlarges a small one", () => {
    expect(sendSize(1200, 1600)).toEqual({ width: 1200, height: 1600 })
  })
})
