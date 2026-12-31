/**
 * "Áo thun đẹp.png" becomes "Ao-thun-dep.png". File names of an upload arrive with their UTF-8 bytes read as
 * Latin-1, which would otherwise end up in every photo's address
 */
export function plainName(filename: string): string {
  const ascii = readableName(filename)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
  // A name without a single Latin letter still needs something in front of its extension
  return ascii.replace(/[^A-Za-z0-9._/-]+/g, "-").replace(/^-+(?=[^.])/, "").replace(/(^|\/)-*(?=\.[^/]*$|$)/, "$1file")
}

export function readableName(filename: string): string {
  const bytes = Buffer.from(filename, "latin1")
  const decoded = bytes.toString("latin1") === filename ? bytes.toString("utf8") : filename
  return decoded.includes("\uFFFD") ? filename : decoded
}

/**
 * Medusa's own rule is that an upload without `access` is private: exports of orders and customers, and the
 * pieces of a product import. The spreadsheet of an import comes through the photo route, which calls everything public
 */
export function isPrivateUpload(file: { filename: string; mimeType: string; access?: "public" | "private" }): boolean {
  return file.access !== "public" || /csv/i.test(file.mimeType) || /\.csv$/i.test(file.filename)
}
