const MAX_BYTES = 80 * 1024 * 1024

export class DownloadError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

/** Fetches a file of at most 80 MB. The caller has checked that the address may be contacted */
export async function download(url: string, timeoutMs = 30_000): Promise<Uint8Array> {
  // A redirect could leave the allowed origin, so it counts as a failure
  const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(timeoutMs) })
  if (!res.ok) throw new DownloadError(`Could not download ${url} (${res.status})`, res.status)

  const declared = Number(res.headers.get("content-length") ?? 0)
  if (declared > MAX_BYTES) throw new Error(`File is too large: ${url}`)

  const bytes = new Uint8Array(await res.arrayBuffer())
  if (bytes.length > MAX_BYTES) throw new Error(`File is too large: ${url}`)
  return bytes
}
