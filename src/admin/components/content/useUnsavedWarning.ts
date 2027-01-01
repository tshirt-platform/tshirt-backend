import { useEffect, useRef } from "react"
import { useBlocker } from "react-router-dom"
import { usePrompt } from "@medusajs/ui"

/**
 * Asks before changes are lost: by another page of the admin, and by closing or reloading the tab.
 * Call what it returns right before leaving on purpose, such as after saving something new.
 */
export function useUnsavedWarning(changed: boolean): () => void {
  const guard = useRef(changed)
  guard.current = changed
  const prompt = usePrompt()
  const blocker = useBlocker(({ currentLocation, nextLocation }) => guard.current && currentLocation.pathname !== nextLocation.pathname)

  useEffect(() => {
    if (!changed) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [changed])

  const asking = useRef(false)
  useEffect(() => {
    if (blocker.state !== "blocked" || asking.current) return
    asking.current = true
    void prompt({
      title: "Bỏ các thay đổi?",
      description: "Những gì vừa sửa chưa được lưu.",
      confirmText: "Bỏ thay đổi",
      cancelText: "Sửa tiếp",
    }).then((leave) => {
      asking.current = false
      if (leave) blocker.proceed()
      else blocker.reset()
    })
  }, [blocker, prompt])

  return () => {
    guard.current = false
  }
}
