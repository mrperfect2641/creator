import { afterEach, expect, test, vi } from "vitest";
import { address } from "../lib/visitor-ip";

afterEach(() => {
  vi.unstubAllEnvs();
});
const read = (headers: Record<string, string>) =>
  address(new Request("https://example.org", { headers }));

test("uses only the configured proxy header for IPv4 and IPv6", () => {
  vi.stubEnv("ANALYTICS_IP_HEADER", " X-Real-IP ");
  expect(read({ "x-real-ip": "1.1.1.1", "x-forwarded-for": "192.0.2.1" })).toBe(
    "1.1.1.1",
  );
  expect(read({ "x-real-ip": "::ffff:8.8.8.8" })).toBe("8.8.8.8");
  expect(read({ "x-real-ip": "2606:4700:4700::1111" })).toBe(
    "2606:4700:4700::1111",
  );
  expect(read({ "x-forwarded-for": "192.0.2.1" })).toBeNull();
});

test("rejects unconfigured, malformed and ambiguous sources", () => {
  for (const key of ["", "other-header"]) {
    vi.stubEnv("ANALYTICS_IP_HEADER", key);
    expect(
      read({ "x-real-ip": "1.1.1.1", "other-header": "192.0.2.1" }),
    ).toBeNull();
  }
  vi.stubEnv("ANALYTICS_IP_HEADER", "x-forwarded-for");
  for (const ip of ["192.0.2.1, 1.1.1.1", "fe80::1%eth0", "invalid"]) {
    expect(read({ "x-forwarded-for": ip })).toBeNull();
  }
});

test("ignores local, private, carrier, multicast and documentation addresses", () => {
  vi.stubEnv("ANALYTICS_IP_HEADER", "nginx");
  for (const ip of [
    "127.0.0.1",
    "10.1.2.3",
    "172.20.0.1",
    "192.168.1.1",
    "100.64.1.1",
    "169.254.1.1",
    "203.0.113.7",
    "224.1.1.1",
    "::1",
    "::ffff:c0a8:101",
    "fd00::1",
    "fe80::1",
    "2001:db8::1",
    "ff00::1",
  ]) {
    expect(
      read({ "x-real-ip": ip, "x-forwarded-for": "8.8.8.8" }),
      ip,
    ).toBeNull();
  }
});

test("nginx trusts only the appended peer when X-Real-IP is missing", () => {
  vi.stubEnv("ANALYTICS_IP_HEADER", "nginx");
  expect(read({ "x-forwarded-for": "8.8.8.8, 13.232.0.1" })).toBe("13.232.0.1");
  expect(read({ "x-forwarded-for": "8.8.8.8, 10.0.0.1" })).toBeNull();
});
