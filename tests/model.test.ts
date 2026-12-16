import { test, expect, describe } from "vitest";
import {
  at,
  conflict,
  dateKey,
  deadline,
  defaults,
  hour,
  invalid,
  local,
  minute,
  problem,
  samples,
  slots,
  state,
  time,
  emailIssue,
} from "../lib/model";
const day = "2026-12-21";
const zone = "Asia/Kolkata";
const now = at("2026-12-18", 600, zone);
describe("availability", () => {
  test("keeps a break without extending a session past working hours", () => {
    const cfg = defaults();
    cfg.week[0] = [[600, 780]];
    expect(slots(day, cfg, 30, [], now).map((t) => time(t, zone))).toEqual([
      "10:00 AM",
      "10:45 AM",
      "11:30 AM",
      "12:15 PM",
    ]);
  });
  test("blocks overlapping and reversed times, permits adjacent hours", () => {
    expect(
      problem([
        [500, 600],
        [550, 660],
      ]),
    ).toBeTruthy();
    expect(problem([[720, 650]])).toBeTruthy();
    expect(
      problem([
        [600, 630],
        [500, 600],
      ]),
    ).toBe("");
  });
  test("blocks dates inclusively without cancelling prior commitments", () => {
    const cfg = defaults(),
      calls = samples(now);
    cfg.blocked = [{ from: "2026-12-20", to: day, note: "Away" }];
    expect(slots(day, cfg, 30, calls, now)).toEqual([]);
    expect(state(calls[2], now)).toBe("Confirmed");
  });
  test("honors notice, horizon and time zones", () => {
    const cfg = defaults();
    expect(slots(day, cfg, 30, [], at(day, 0, zone))).toHaveLength(0);
    expect(slots("2027-02-01", cfg, 30, [], now)).toHaveLength(0);
    expect(dateKey(local(at(day, 60, zone), "America/New_York"))).toBe(
      "2026-12-20",
    );
    expect(
      time(at("2027-03-14", 600, "America/New_York"), "America/New_York"),
    ).toBe("10:00 AM");
    cfg.notice = 48;
    cfg.horizon = 1;
    expect(invalid(cfg)).toBeTruthy();
  });
});
describe("contact email", () => {
  test("requires @ and a real domain ending", () => {
    expect(emailIssue("anuragyadav")).toMatch(/including @/);
    expect(emailIssue("anuragyadav@gmail")).toMatch(/\.com or \.in/);
    expect(emailIssue("anurag@gmail.c")).toMatch(/valid email/);
    expect(emailIssue("  name@brand.co.in  ")).toBe("");
    expect(emailIssue("name@studio.com")).toBe("");
  });
});
describe("request lifecycle", () => {
  const c = samples(now)[0];
  test("earlier deadline wins", () => {
    expect(deadline(c)).toBe(c.created + 48 * hour);
    const soon = { ...c, start: now + 6 * hour };
    expect(state(soon, now + 4 * hour)).toBe("Expired");
    expect(state(soon, now + 3 * hour)).toBe("Pending");
  });
  test("first confirmation reserves a slot and its buffer", () => {
    expect(conflict(c.start, 30, [c], 15, now)).toBe(false);
    const calls = [{ ...c, status: "Confirmed" as const }];
    expect(conflict(c.start, 30, calls, 15, now)).toBe(true);
    expect(conflict(c.start + 40 * minute, 30, calls, 15, now)).toBe(true);
    expect(conflict(c.start + 45 * minute, 30, calls, 15, now)).toBe(false);
  });
  test("past calls distinguish attendance", () => {
    const call = samples(now)[2];
    expect(state(call, now + hour)).toBe("Missed");
    expect(state({ ...call, joined: true }, now + hour)).toBe("Completed");
  });
});
