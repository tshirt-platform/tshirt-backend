/** tshirt-render is internal: only this server calls it, with a key when one is set */
export function renderUrl(path: string): string {
  return `${(process.env.RENDER_SERVICE_URL || "http://localhost:8001").replace(/\/+$/, "")}${path}`
}

export function renderHeaders(): Record<string, string> {
  return process.env.RENDER_API_KEY ? { "X-Api-Key": process.env.RENDER_API_KEY } : {}
}
