import { sendSiteFile } from "../../../../lib/site/send-file"

/** For the store's proxy, which sends the publishable key as Medusa asks of everything under /store */
export const GET = sendSiteFile
