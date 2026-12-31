import { useCallback, useEffect, useRef, useState } from "react"
import type { GarmentColor } from "@tshirt-platform/shared"
import { finished, isBlank, measured, toMeasure, type DraftLine } from "../../lib/template-lines"
import type { TemplateLine } from "../../lib/templates"

/** A page of the store that draws templates with the store's own code. Its side is lib/templates/preview-messages.ts there */
const PAGE = "/template-preview"
const PATIENCE_MS = 12_000
const EXPORT_MS = 10_000
/** How long saving waits for a preview that is still opening */
const SAVE_MS = 4_000

type Answer =
  | { type: "template-preview:ready" }
  | { type: "template-preview:drawn"; id: number; heights: number[] }
  | { type: "template-preview:picture"; id: number; png: Blob | null }

export type PreviewStatus = "connecting" | "ready" | "lost"
/** A line's height depends on nothing but the line, so an answer is good for as long as the editor is open */
const keyOf = (line: DraftLine) => JSON.stringify(toMeasure(line))
const bare = ({ hex, is_dark }: GarmentColor) => ({ hex, is_dark })

/** Talks to the preview frame: only ever to the store's address, and only hears that frame */
export function usePreviewFrame(origins: string[], lines: DraftLine[], cloths: GarmentColor[]) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<PreviewStatus>("connecting")
  const [heights, setHeights] = useState<ReadonlyMap<string, number>>(new Map())
  // For saving, which waits across renders
  const now = useRef({ status, heights })
  now.current = { status, heights }
  const lastId = useRef(0)
  const drawn = useRef<string[]>([])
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
        const found = drawn.current.flatMap((key, i): [string, number][] => (Number(answer.heights[i]) > 0 ? [[key, Number(answer.heights[i])]] : []))
        setHeights((known) => new Map([...known, ...found]))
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

  const asked = JSON.stringify({ lines: lines.map(toMeasure).filter((l) => !isBlank(l)), cloths: cloths.map(bare) })
  useEffect(() => {
    if (status !== "ready") return
    const drawing: { lines: TemplateLine[] } = JSON.parse(asked)
    drawn.current = drawing.lines.map(keyOf)
    say({ type: "template-preview:draw", id: ++lastId.current, ...drawing })
  }, [status, asked, say])

  const latestSay = useRef(say)
  latestSay.current = say

  const heightOf = useCallback((line: DraftLine) => heights.get(keyOf(line)), [heights])

  /** The lines as they are to be saved. Waits a little for a preview that is still opening, to have real heights */
  const finalLines = useCallback(async (draft: DraftLine[]): Promise<TemplateLine[]> => {
    const until = Date.now() + SAVE_MS
    const open = () => {
      const { status, heights } = now.current
      return status === "connecting" || (status === "ready" && draft.some((l) => l.original && !heights.has(keyOf(l))))
    }
    while (open() && Date.now() < until) await new Promise((done) => setTimeout(done, 50))
    return draft.map((l) => finished(measured(l, now.current.heights.get(keyOf(l)))))
  }, [])

  /** A small picture of the template; null when the store did not make one */
  const toPicture = useCallback((template: TemplateLine[], cloth: GarmentColor): Promise<Blob | null> => {
    if (now.current.status !== "ready") return Promise.resolve(null)
    // Not among the numbers of the drawings, or the last of those would look out of date
    const id = -(pictures.current.size + 1)
    return new Promise<Blob | null>((done) => {
      const timer = setTimeout(() => done(null), EXPORT_MS)
      pictures.current.set(id, (png) => {
        clearTimeout(timer)
        done(png)
      })
      latestSay.current({ type: "template-preview:export", id, lines: template, cloth: bare(cloth), size: 480 })
    })
  }, [])

  return {
    frame,
    status,
    heightOf,
    finalLines,
    src: origin && `${origin}${PAGE}`,
    attempt,
    retry: useCallback(() => setAttempt((n) => n + 1), []),
    toPicture,
  }
}
