import { useEffect, useState } from "react"
import { toast } from "@medusajs/ui"
import {
  dropStorage, firstInput, forgetPlace, loadStorage, saveStorage, testStorage,
  type Answer, type FieldErrors, type ProbeResult, type StorageInput, type StorageView,
} from "../../lib/storage"

export type Busy = "test" | "save" | "force" | "drop" | "forget" | null

export function useStorage() {
  const [view, setView] = useState<StorageView | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [input, setInput] = useState<StorageInput | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [test, setTest] = useState<ProbeResult | null>(null)
  /** The last save was refused because of the test, so saving anyway may be offered */
  const [refused, setRefused] = useState(false)
  const [busy, setBusy] = useState<Busy>(null)

  function show(next: StorageView) {
    setView(next)
    setInput(firstInput(next))
  }

  async function load() {
    setLoadError(null)
    try {
      show(await loadStorage())
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Không đọc được cài đặt lưu trữ")
    }
  }
  useEffect(() => void load(), [])

  function change(part: Partial<StorageInput>) {
    setInput((now) => now && { ...now, ...part })
    setErrors((now) => Object.fromEntries(Object.entries(now).filter(([field]) => !(field in part))))
    // A result only speaks for the values it was made with
    setTest(null)
    setRefused(false)
  }

  async function run(what: Exclude<Busy, null>, action: () => Promise<Answer>): Promise<Answer | null> {
    setBusy(what)
    setErrors({})
    setTest(null)
    setRefused(false)
    try {
      const answer = await action()
      setErrors(answer.errors ?? {})
      setTest(answer.test ?? null)
      if (answer.storage) show(answer.storage)
      if (answer.errors) toast.error("Có mục cần sửa trong biểu mẫu")
      return answer
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Thao tác thất bại")
      return null
    } finally {
      setBusy(null)
    }
  }

  async function save(force = false) {
    if (!input) return
    const answer = await run(force ? "force" : "save", () => saveStorage(input, force))
    if (answer?.storage) toast.success("Đã lưu. File mới sẽ vào kho này")
    else if (answer?.test) setRefused(true)
  }

  async function drop() {
    const answer = await run("drop", dropStorage)
    if (answer?.storage) toast.success("Đã bỏ cài đặt trong trang này")
  }

  async function forget(address: string) {
    const answer = await run("forget", () => forgetPlace(address))
    if (answer?.storage) toast.success("Đã bỏ nơi lưu này")
  }

  return {
    view, loadError, input, errors, test, refused, busy, load, change, save, drop, forget,
    check: () => input && run("test", () => testStorage(input)),
  }
}
