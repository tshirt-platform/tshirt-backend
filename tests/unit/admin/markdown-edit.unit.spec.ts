import { inserted, insertedBlock, marked, slugOf, wrapped } from "../../../src/admin/lib/markdown-edit"

const at = (text: string, start = text.length, end = start) => ({ text, start, end })

describe("markdown tools", () => {
  it("puts marks around the selection and takes them off again", () => {
    const bold = wrapped(at("một hai", 4, 7), "**", "x")
    expect(bold).toEqual(at("một **hai**", 6, 9))
    expect(wrapped(bold, "**", "x")).toEqual(at("một hai", 4, 7))
  })

  it("keeps the spaces around a selected word outside", () => expect(wrapped(at("a b c", 1, 4), "**", "x").text).toBe("a **b** c"))

  it("adds italics to bold words instead of breaking them", () => {
    const both = wrapped(at("**a**", 2, 3), "*", "x")
    expect(both.text).toBe("***a***")
    expect(wrapped(both, "*", "x").text).toBe("**a**")
  })

  it("marks every selected line, and swaps or removes marks", () => {
    const list = marked(at("a\nb", 0, 3), () => "- ")
    expect(list.text).toBe("- a\n- b")
    expect(marked(list, (i) => `${i + 1}. `).text).toBe("1. a\n2. b")
    expect(marked(list, () => "- ").text).toBe("a\nb")
    expect(marked(at("\na", 0), () => "## ").text).toBe("## \na")
  })

  it("selects what is still to be written", () => expect(inserted(at("x"), "[a](https://)", "https://")).toEqual(at("x[a](https://)", 5, 13)))

  it("puts a picture after the line, never into it", () => {
    expect(insertedBlock(at("**ab** c\nd", 3), "![]()").text).toBe("**ab** c\n\n![]()\n\nd")
    expect(insertedBlock(at(""), "![]()").text).toBe("![]()\n")
    expect(insertedBlock(at("a\n\nb", 1), "![]()").text).toBe("a\n\n![]()\n\nb")
  })

  it("makes an address out of a title", () => expect(slugOf("  Chính sách Đổi/trả! ")).toBe("chinh-sach-doi-tra"))
})
