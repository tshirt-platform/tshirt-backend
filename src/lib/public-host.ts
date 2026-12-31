import { lookup } from "node:dns/promises"
import { BlockList, isIP } from "node:net"

const PRIVATE = new BlockList()
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) PRIVATE.addSubnet(net, bits, "ipv4")
for (const [net, bits] of [
  ["::", 127], ["64:ff9b::", 96], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8],
] as const) PRIVATE.addSubnet(net, bits, "ipv6")

/** Also true for an IPv4 address written as IPv6 (::ffff:10.0.0.1), which BlockList checks as IPv4 */
export function isPrivateAddress(ip: string): boolean {
  const family = isIP(ip)
  return family !== 0 && PRIVATE.check(ip, family === 6 ? "ipv6" : "ipv4")
}

/** Judges the name alone: an address of this machine or its network, or a name only that network knows */
export function isPrivateHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase()
  if (isIP(host)) return isPrivateAddress(host)
  return !host.includes(".") || /\.(localhost|local|internal|lan|home|corp|intranet)$/.test(host)
}

/** A public name can still point inside. A name that does not resolve is left to the connection test */
export async function resolvesToPrivate(hostname: string): Promise<boolean> {
  try {
    const found = await lookup(hostname.replace(/^\[|\]$/g, ""), { all: true })
    return found.some(({ address }) => isPrivateAddress(address))
  } catch {
    return false
  }
}
