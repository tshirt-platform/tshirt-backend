import { lookup } from "node:dns/promises"
import { isPrivateAddress } from "../public-host"
import { SendFailure } from "./failures"

type Lookup = (host: string) => Promise<{ address: string; family: number }[]>
const everyAddress: Lookup = (host) => lookup(host, { all: true })

/** Whether this server may only send through mail servers outside its own network */
export const publicOnly = (env: NodeJS.ProcessEnv = process.env): boolean => env.NODE_ENV === "production" && env.SMTP_PRIVATE_HOSTS !== "true"

/**
 * The address to connect to. A name that was public when it was saved can point inside the network today, so it is
 * looked up again, and the connection goes to the very address that was looked at. Null where anything is allowed
 */
export async function checkedAddress(host: string, env: NodeJS.ProcessEnv = process.env, find: Lookup = everyAddress): Promise<string | null> {
  if (!publicOnly(env)) return null
  const found = await find(host).catch((e: unknown) => {
    throw new SendFailure("setup", "Không tìm thấy máy chủ mail này. Hãy kiểm tra lại tên máy chủ.", String(e))
  })
  if (found.length === 0 || found.some(({ address }) => isPrivateAddress(address))) {
    throw new SendFailure("setup", "Máy chủ mail đang trỏ vào mạng nội bộ nên không gửi. Hãy dùng máy chủ mail có địa chỉ công khai.", `${host} is ${found.map((f) => f.address).join(", ")}`)
  }
  // Many servers have no IPv6 of their own
  return (found.find((f) => f.family === 4) ?? found[0]).address
}
