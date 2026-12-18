import { isIP } from "node:net";

export function ipHeader() {
  const key = process.env.ANALYTICS_IP_HEADER?.trim().toLowerCase();
  return key &&
    ["x-real-ip", "cf-connecting-ip", "x-forwarded-for"].includes(key)
    ? key
    : null;
}

// Only use the header the deployment's trusted proxy overwrites.
export function address(req: Request) {
  const key = ipHeader();
  const ip = key && req.headers.get(key)?.trim();
  if (!ip || ip.includes("%") || !isIP(ip)) return null;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  return mapped ? mapped[1] : ip;
}
