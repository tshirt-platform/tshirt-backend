import { hint, open, seal, SettingsLockedError } from "../../../../src/modules/shop-settings/crypto"

const env = { JWT_SECRET: "a".repeat(40) } as unknown as NodeJS.ProcessEnv

describe("shop settings keys", () => {
  it("come back as they were, and never appear in what is stored", () => {
    const sealed = seal("sepay", { token: "very-secret-token" }, env)
    expect(sealed).not.toContain("very-secret")
    expect(open("sepay", sealed, env)).toEqual({ token: "very-secret-token" })
    expect(seal("sepay", { token: "very-secret-token" }, env)).not.toBe(sealed)
  })

  it("are locked under another secret, another name or after a change", () => {
    const sealed = seal("sepay", { token: "x" }, env)
    const other = { JWT_SECRET: "b".repeat(40) } as unknown as NodeJS.ProcessEnv
    expect(() => open("sepay", sealed, other)).toThrow(SettingsLockedError)
    expect(() => open("storage", sealed, env)).toThrow(SettingsLockedError)
    expect(() => open("sepay", sealed.slice(0, -2) + "AA", env)).toThrow(SettingsLockedError)
    expect(() => open("sepay", "nonsense", env)).toThrow(SettingsLockedError)
  })

  it("use a key of their own when there is one", () => {
    const own = { ...env, SETTINGS_ENCRYPTION_KEY: "k".repeat(40) }
    const sealed = seal("sepay", { token: "x" }, own)
    expect(open("sepay", sealed, { ...own, JWT_SECRET: "changed" })).toEqual({ token: "x" })
  })

  it("show only their end, and nothing of a short one", () => {
    expect(hint("abcdefghijkl")).toBe("••••ijkl")
    expect(hint("abc")).toBe("••••")
  })
})
