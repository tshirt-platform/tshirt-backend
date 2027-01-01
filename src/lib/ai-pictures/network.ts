import { isIPv4, isIPv6 } from "node:net"

/** The eight groups of an IPv6 address, with "::" and a dotted end written out */
function groupsOf(address: string): string[] {
  const plain = address.replace(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/, (_, a, b, c, d) =>
    `${((Number(a) << 8) | Number(b)).toString(16)}:${((Number(c) << 8) | Number(d)).toString(16)}`)
  const [head, tail] = plain.split("::").map((part) => part.split(":").filter(Boolean))
  const groups = tail ? [...head, ...Array<string>(8 - head.length - tail.length).fill("0"), ...tail] : head
  return groups.map((g) => parseInt(g, 16).toString(16))
}

/**
 * Who to count an address as. One customer holds a whole IPv6 /64 and can take a new address from it at any
 * time, so that is counted as one; an IPv4 address written as IPv6 is the same visitor as without
 */
export function networkOf(address: string): string {
  const bare = address.split("%")[0]
  if (isIPv4(bare) || !isIPv6(bare)) return bare
  const groups = groupsOf(bare)
  if (groups.slice(0, 5).every((g) => g === "0") && groups[5] === "ffff") {
    return groups.slice(6).flatMap((g) => [parseInt(g, 16) >> 8, parseInt(g, 16) & 255]).join(".")
  }
  return `${groups.slice(0, 4).join(":")}::/64`
}
