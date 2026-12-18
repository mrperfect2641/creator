import { afterEach, expect, test, vi } from "vitest";
import { address } from "../lib/visitor-ip";

afterEach(() => {
  vi.unstubAllEnvs();
});
const read = (headers: Record<string, string>) =>
  address(new Request("https://example.org", { headers }));

test("uses only the configured proxy header for IPv4 and IPv6", () => {
  vi.stubEnv("ANALYTICS_IP_HEADER", " X-Real-IP ");
  expect(
    read({ "x-real-ip": "203.0.113.1", "x-forwarded-for": "192.0.2.1" }),
  ).toBe("203.0.113.1");
  expect(read({ "x-real-ip": "::ffff:203.0.113.2" })).toBe("203.0.113.2");
  expect(read({ "x-real-ip": "2001:db8::1" })).toBe("2001:db8::1");
  expect(read({ "x-forwarded-for": "192.0.2.1" })).toBeNull();
});

test("rejects unconfigured, malformed and ambiguous sources", () => {
  for (const key of ["", "other-header"]) {
    vi.stubEnv("ANALYTICS_IP_HEADER", key);
    expect(
      read({ "x-real-ip": "203.0.113.1", "other-header": "192.0.2.1" }),
    ).toBeNull();
  }
  vi.stubEnv("ANALYTICS_IP_HEADER", "x-forwarded-for");
  for (const ip of ["192.0.2.1, 203.0.113.1", "fe80::1%eth0", "invalid"]) {
    expect(read({ "x-forwarded-for": ip })).toBeNull();
  }
});
