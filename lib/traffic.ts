import { useEffect } from "react";

export const trafficNotice =
  "This creator sees page and booking activity. A browser ID estimates repeat visits. IP addresses, when available, are visible for up to 30 days.";
const memory = new Map<string, string>();
export function visitorId(username: string) {
  const key = "traffic:" + username;
  try {
    const saved = localStorage.getItem(key)?.split(":");
    if (saved?.[0] && Number(saved[1]) > Date.now()) return saved[0];
    const id = crypto.randomUUID();
    localStorage.setItem(key, id + ":" + (Date.now() + 90 * 86400000));
    return id;
  } catch {
    if (!memory.has(key)) memory.set(key, crypto.randomUUID());
    return memory.get(key)!;
  }
}
export function track(username: string, kind: "landing" | "form" | "click") {
  void fetch("/api", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "traffic",
      username,
      kind,
      visitor: visitorId(username),
      event: crypto.randomUUID(),
    }),
  }).catch(() => {});
}
export function useVisit(
  username: string | undefined,
  kind: "landing" | "form",
) {
  useEffect(() => {
    if (!username) return;
    let sent = false;
    const visit = () => {
      if (!sent && document.visibilityState === "visible") {
        sent = true;
        track(username, kind);
        document.removeEventListener("visibilitychange", visit);
      }
    };
    const timer = setTimeout(visit, 0);
    document.addEventListener("visibilitychange", visit);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visit);
    };
  }, [username, kind]);
}
