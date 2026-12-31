import { useState } from "react"
import { sampleUrl, type Mockup, type SampleArt } from "../../lib/api"
import { closeUp, fitWidth } from "./fit"

type Props = { mockup: Mockup; hex: string; art: SampleArt; width?: number; fit?: boolean; close?: boolean }

/** The mockup as the render service draws it. The last picture stays up until the next one is ready */
export function SamplePicture({ mockup, hex, art, width = 700, fit = false, close = false }: Props) {
  const url = sampleUrl(mockup, hex, art, width)
  const [shown, setShown] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const near = close ? closeUp(mockup) : null
  const whole = { aspectRatio: `${mockup.width} / ${mockup.height}`, ...(fit ? { width: fitWidth(mockup) } : {}) }

  return (
    <div
      className="bg-ui-bg-subtle relative mx-auto w-full overflow-hidden rounded-md"
      style={near?.frame ?? whole}
    >
      <div className="absolute" style={near?.photo ?? { inset: 0 }}>
        {shown && shown !== url && <img src={shown} alt="" className="absolute inset-0 size-full opacity-60" />}
        <img
          key={url}
          src={url}
          alt={`Xem thử ${mockup.name}`}
          draggable={false}
          onLoad={() => setShown(url)}
          onError={() => setFailed(url)}
          className={`absolute inset-0 size-full ${shown === url ? "" : "opacity-0"}`}
        />
      </div>
      {shown !== url && (
        <p className="bg-ui-bg-base text-ui-fg-subtle absolute left-2 top-2 rounded px-2 py-1 text-xs" role="status">
          {failed === url ? "Không dựng được ảnh" : "Đang dựng…"}
        </p>
      )}
    </div>
  )
}
