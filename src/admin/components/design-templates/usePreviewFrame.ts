import { useCallback, useEffect, useRef, useState } from "react"
import type { GarmentColor } from "@tshirt-platform/shared"
import { isBlank } from "../../lib/template-form"
import type { TemplateLine } from "../../lib/templates"

/** A page of the store that draws templates with the store's own code. Its side is lib/templates/preview-messages.ts there */
const PAGE = "/template-preview"
const PATIENCE_MS = 12_000
const EXPORT_MS = 10_000

type Answer =
  | { type: "template-preview:ready" }
  | { type: "template-preview:drawn"; id: number; heights: number[] }
  | { type: "template-preview:picture"; id: number; png: Blob | null }

export type PreviewStatus = "connecting" | "ready" | "lost"
const bare = ({ hex, is_dark }: GarmentColor) => ({ hex, is_dark })

/** Talks to the preview frame: only ever to the store's address, and only hears that frame */
export function usePreviewFrame(origins: string[], lines: TemplateLine[], cloths: GarmentColor[]) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<PreviewStatus>("connecting")
  const [heights, setHeights] = useState<(number | undefined)[]>([])
  const lastId = useRef(0)
  const drawn = useRef<number[]>([])
  const pictures = useRef(new Map<number, (png: Blob | null) => void>())
  // STORE_CORS may name several addresses; the first one that answers is used
  const origin = origins.length > 0 ? origins[attempt % origins.length] : null

  const say = useCallback((message: Record<string, unknown>) => {
    if (origin) frame.current?.contentWindow?.postMessage(message, origin)
  }, [origin])

  useEffect(() => {
    if (!origin) return setStatus("lost")
    setStatus("connecting")
    const hello = setInterval(() => say({ type: "template-preview:hello" }), 250)
    const giveUp = setTimeout(() => {
      clearInterval(hello)
      if ((attempt + 1) % origins.length === 0) setStatus("lost")
      else setAttempt(attempt + 1)
    }, PATIENCE_MS)
    const listen = (e: MessageEvent<Answer>) => {
      if (e.origin !== origin || e.source !== frame.current?.contentWindow) return
      const answer = e.data
      if (answer?.type === "template-preview:ready") {
        clearInterval(hello)
        clearTimeout(giveUp)
        setStatus("ready")
      } else if (answer?.type === "template-preview:drawn" && answer.id === lastId.current && Array.isArray(answer.heights)) {
        const all: (number | undefined)[] = []
        drawn.current.forEach((line, i) => (all[line] = Number(answer.heights[i]) || undefined))
        setHeights(all)
      } else if (answer?.type === "template-preview:picture") {
        pictures.current.get(answer.id)?.(answer.png instanceof Blob ? answer.png : null)
      }
    }
    window.addEventListener("message", listen)
    return () => {
      clearInterval(hello)
      clearTimeout(giveUp)
      window.removeEventListener("message", listen)
    }
  }, [origin, attempt, say, origins.length])

  const asked = JSON.stringify({ lines: lines.filter((l) => !isBlank(l)), cloths: cloths.map(bare) })
  useEffect(() => {
    if (status !== "ready") return
    drawn.current = lines.flatMap((l, i) => (isBlank(l) ? [] : [i]))
    say({ type: "template-preview:draw", id: ++lastId.current, ...JSON.parse(asked) })
  }, [status, asked, say])

  /** A small picture of the template; null when the store did not make one */
  const toPicture = useCallback((template: TemplateLine[], cloth: GarmentColor): Promise<Blob | null> => {
    if (status !== "ready") return Promise.resolve(null)
    // Not among the numbers of the drawings, or the last of those would look out of date
    const id = -(pictures.current.size + 1)
    return new Promise<Blob | null>((done) => {
      const timer = setTimeout(() => done(null), EXPORT_MS)
      pictures.current.set(id, (png) => {
        clearTimeout(timer)
        done(png)
      })
      say({ type: "template-preview:export", id, lines: template, cloth: bare(cloth), size: 480 })
    })
  }, [status, say])

  return {
    frame,
    status,
    heights,
    src: origin && `${origin}${PAGE}`,
    attempt,
    retry: useCallback(() => setAttempt((n) => n + 1), []),
    toPicture,
  }
}
