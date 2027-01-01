import type { PrintJobStatus } from "@tshirt-platform/shared"
import { dueEmails, outdated, type Snapshot } from "../../../../src/lib/emails/due"
import { KINDS } from "../../../../src/lib/emails/kinds"
import { nextSince, readSettings, type Since } from "../../../../src/lib/emails/settings"

const HOUR = 3600_000
const NOW = Date.parse("2026-05-20T08:00:00Z")
const ago = (hours: number) => new Date(NOW - hours * HOUR)
const jobs = (...list: [PrintJobStatus, number][]) => list.map(([status, hours]) => ({ status, updated_at: ago(hours) }))
const order = (over: Partial<Snapshot> = {}): Snapshot => ({
  created_at: ago(10), canceled: false, canceled_at: null, jobs: jobs(["pending", 10]), transfer: null, ...over,
})
const since = (hours: number, kinds: Since["kinds"] = {}): Since => ({ all: ago(hours).toISOString(), kinds })
const everything = readSettings({ enabled: true, kinds: Object.fromEntries(KINDS.map((k) => [k, { on: true }])) })
const due = (o: Snapshot, s = since(1000), settings = everything) => dueEmails(o, settings, s, NOW).map((d) => d.kind)

describe("emails an order should have", () => {
  it("tells of a new order, and nothing while emails are off", () => {
    expect(due(order())).toEqual(["order_placed", "new_order"])
    expect(due(order(), since(1000), { ...everything, enabled: false })).toEqual([])
  })
  it("says nothing about what happened before the switch, and nothing old", () => {
    expect(due(order(), since(9))).toEqual([])
    expect(due(order({ jobs: jobs(["processing", 2]) }), since(9))).toEqual(["printing"])
    expect(due(order({ created_at: ago(80), jobs: jobs(["pending", 80]) }))).toEqual([])
    expect(due(order(), since(1000, { order_placed: ago(1).toISOString() }))).toEqual(["new_order"])
  })
  it("waits for the last print of an order with several", () => {
    const stage = (o: Snapshot) => due(o, since(9))
    expect(stage(order({ jobs: jobs(["processing", 2], ["pending", 10]) }))).toEqual([])
    expect(stage(order({ jobs: jobs(["processing", 2], ["processing", 1]) }))).toEqual(["printing"])
    expect(stage(order({ jobs: jobs(["shipped", 2], ["processing", 1]) }))).toEqual(["printing"])
    expect(stage(order({ jobs: jobs(["shipped", 2], ["cancelled", 1]) }))).toEqual(["shipped"])
  })
  it("tells once of a cancelled order, however it was cancelled", () => {
    expect(due(order({ canceled: true, canceled_at: ago(1) }))).toEqual(["cancelled"])
    expect(due(order({ jobs: jobs(["cancelled", 2], ["cancelled", 1]) }))).toEqual(["cancelled"])
    expect(due(order({ canceled: true, canceled_at: ago(100) }))).toEqual([])
  })
  it("tells of money when the order is released and money really came", () => {
    const transfer = { waiting: false, released_at: ago(1), received: 200_000 }
    expect(due(order({ transfer }), since(9))).toEqual(["paid"])
    expect(due(order({ transfer: { ...transfer, received: 0 } }), since(9))).toEqual([])
    expect(due(order({ transfer: { ...transfer, waiting: true } }), since(9))).toEqual([])
  })
  it("reminds within two days of the chosen hour, and not of orders from before the switch", () => {
    const waiting = { waiting: true, released_at: null, received: 0 }
    const at = (hours: number, s?: Since) => due(order({ created_at: ago(hours), jobs: [], transfer: waiting }), s).includes("transfer_reminder")
    expect([at(23), at(25), at(71), at(73)]).toEqual([false, true, true, false])
    expect(at(25, since(9))).toBe(false)
  })
  it("reminds after the longest time that can be chosen", () => {
    const week = { ...everything, reminder_hours: 168 }
    const waiting = order({ created_at: ago(200), jobs: [], transfer: { waiting: true, released_at: null, received: 0 } })
    expect(dueEmails(waiting, week, since(1000), NOW)).toEqual([{ kind: "transfer_reminder", at: ago(32) }])
  })
})

describe("at the moment of sending", () => {
  it("drops what is no longer true", () => {
    expect(outdated("order_placed", order())).toBeNull()
    expect(outdated("printing", order({ jobs: jobs(["shipped", 1]) }))).not.toBeNull()
    expect(outdated("shipped", order({ jobs: jobs(["shipped", 1]) }))).toBeNull()
    expect(outdated("order_placed", order({ canceled: true }))).not.toBeNull()
    expect(outdated("order_placed", order({ jobs: jobs(["delivered", 1]) }))).not.toBeNull()
    expect(outdated("paid", order({ jobs: jobs(["processing", 1]) }))).not.toBeNull()
    expect(outdated("paid", order({ jobs: jobs(["proof_approved", 1]) }))).toBeNull()
    expect(outdated("new_order", order({ canceled: true }))).toBeNull()
    expect(outdated("transfer_reminder", order({ transfer: { waiting: false, released_at: ago(1), received: 1 } }))).not.toBeNull()
  })
})

describe("switching on", () => {
  const off = readSettings(null)
  it("starts off, with reminders off too", () => {
    expect(off.enabled).toBe(false)
    expect(KINDS.filter((k) => !off.kinds[k].on)).toEqual(["transfer_reminder"])
  })
  it("starts the clock only for what was off", () => {
    const first = nextSince(off, { all: null, kinds: {} }, { ...off, enabled: true }, new Date(NOW))
    expect(first).toEqual({ all: new Date(NOW).toISOString(), kinds: {} })
    const on = { ...off, enabled: true }
    expect(nextSince(on, first, { ...on, reminder_hours: 5 }, new Date())).toEqual(first)
    const more = { ...on, kinds: { ...on.kinds, transfer_reminder: { ...on.kinds.transfer_reminder, on: true } } }
    expect(nextSince(on, first, more, new Date(NOW + 1)).kinds).toEqual({ transfer_reminder: new Date(NOW + 1).toISOString() })
  })
})
