import { Button } from "@medusajs/ui"
import type { usePreviewFrame } from "./usePreviewFrame"

/** The lettering on the chosen cloth and on its opposite, drawn by the store */
export function PreviewPane({ preview }: { preview: ReturnType<typeof usePreviewFrame> }) {
  const { status, src, attempt, frame, retry } = preview
  return (
    <div className="bg-ui-bg-subtle relative aspect-[2/1] w-full overflow-hidden rounded-lg border">
      {src && (
        <iframe
          key={`${src}-${attempt}`}
          ref={frame}
          src={src}
          title="Xem thử mẫu trên vải"
          sandbox="allow-scripts allow-same-origin"
          tabIndex={-1}
          className={status === "ready" ? "size-full" : "size-full opacity-0"}
        />
      )}
      {status !== "ready" && (
        <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-y-2 p-4 text-center text-sm">
          {status === "connecting" ? (
            "Đang mở phần xem thử…"
          ) : (
            <>
              <p className="font-medium">Chưa xem thử được</p>
              <p className="text-ui-fg-subtle max-w-sm">
                {src ? `Trang này không mở được cửa hàng ở ${new URL(src).host}.` : "Máy chủ chưa có địa chỉ cửa hàng (STORE_CORS)."} Bạn vẫn sửa và lưu được.
              </p>
              {src && <Button size="small" variant="secondary" onClick={retry}>Thử lại</Button>}
            </>
          )}
        </div>
      )}
    </div>
  )
}
