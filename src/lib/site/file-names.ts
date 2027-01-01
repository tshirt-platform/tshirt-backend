/** Where the store shows uploaded pictures. What is saved, and written into texts, is this address */
export const SITE_FILES = "/api/site-files/"
const NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|webp|jpg)$/

export const isSiteFileName = (name: string): boolean => NAME.test(name)
export const isSiteFileUrl = (url: string): boolean => url.startsWith(SITE_FILES) && isSiteFileName(url.slice(SITE_FILES.length))

/** The same picture on this server, for the admin */
export const adminPicture = (url: string | null): string | null =>
  url && isSiteFileUrl(url) ? `/site-files/${url.slice(SITE_FILES.length)}` : url
