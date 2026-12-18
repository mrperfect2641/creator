import { isIP } from "node:net";
import ipaddr from "ipaddr.js";

export function publicIp(value: string | null | undefined) {
  const ip = value?.trim();
  if (!ip || ip.includes("%") || !isIP(ip)) return null;
  const parsed = ipaddr.process(ip);
  if (parsed.range() !== "unicast") return null;
  if (parsed.kind() === "ipv6" && (parsed.toByteArray()[0] & 0xe0) !== 0x20)
    return null;
  return parsed.toString();
}

// The origin must only accept traffic from the configured proxy.
export function visitorSource(req: Request) {
  const key = process.env.ANALYTICS_IP_HEADER?.trim().toLowerCase();
  if (
    !key ||
    !["nginx", "x-real-ip", "cf-connecting-ip", "x-forwarded-for"].includes(key)
  )
    return { ip: null, status: "disabled" };
  let raw = req.headers.get(key === "nginx" ? "x-real-ip" : key);
  if (key === "nginx" && !raw) {
    // Nginx appends the peer on the right. Never search for a public-looking prefix.
    raw = req.headers.get("x-forwarded-for")?.split(",").at(-1) ?? null;
  }
  if (!raw) return { ip: null, status: "missing" };
  const ip = publicIp(raw);
  return {
    ip,
    status: ip ? "active" : isIP(raw.trim()) ? "nonpublic" : "invalid",
  };
}

export function address(req: Request) {
  return visitorSource(req).ip;
}
