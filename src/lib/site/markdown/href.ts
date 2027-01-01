import { isSiteFileUrl } from "../file-names"
import { isTextHref } from "../links"

/** The address as a link of the store, or null. The one part of the markdown that differs between the store and the admin */
export const hrefOf = (address: string): string | null => (isTextHref(address) || isSiteFileUrl(address) ? address : null)
