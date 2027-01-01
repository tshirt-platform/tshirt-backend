import { refusedError, valuesOf } from "../../../src/lib/refusal"
import { requestProblem, requestSchema } from "../../../src/lib/ai-pictures/prompt"

const ask = (prompt: unknown) => {
  const ids = "7d1f9a53-0f3c-4a57-9d8e-0c6b0d7f3a11"
  const read = requestSchema.safeParse({ request_key: ids, visitor: ids, cloth: "light", prompt })
  return read.success ? null : requestProblem(read.error)
}

describe("refusals", () => {
  it("carry their code and values through a workflow error", () => {
    const error = refusedError({ code: "deposit_changed", message: "30%", values: { percent: 30 } })
    expect(error).toMatchObject({ type: "not_allowed", code: "deposit_changed", message: "30%" })
    // What the workflow engine makes of it
    expect(valuesOf({ ...error })).toEqual({ percent: 30 })
  })

  it("pass on nothing but words and numbers", () => {
    expect(valuesOf(Object.assign(new Error("x"), { values: { a: { b: 1 }, c: "d" } }))).toEqual({ c: "d" })
    expect([valuesOf(new Error("x")), valuesOf(null), valuesOf({ values: "x" }), valuesOf({ values: {} })]).toEqual([null, null, null, null])
  })

  it("say what is wrong with a description", () => {
    expect(ask("một con mèo")).toBeNull()
    expect(ask(undefined)?.code).toBe("ai_prompt_short")
    expect(ask("a")?.code).toBe("ai_prompt_short")
    expect(ask("a".repeat(301))).toMatchObject({ code: "ai_prompt_long", values: { count: 300 } })
  })
})
