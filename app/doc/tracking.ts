import { useEffect } from "react";
import { chapters } from "./chapters";
import type { guideEvents } from "@/lib/guide-events";

let visit = "";
function chapterId() {
  const id = location.hash.slice(1).split("-")[0];
  return chapters.find((c) => c.id === id)?.id ?? "start";
}
export function trackGuide(
  event: (typeof guideEvents)[number],
  chapter = chapterId(),
) {
  try {
    if (!visit) {
      visit = crypto.randomUUID();
      try {
        const key = "creator-guide-visit";
        visit = sessionStorage.getItem(key) || visit;
        sessionStorage.setItem(key, visit);
      } catch {}
    }
    void fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ action: "guide", visit, event, chapter }),
    }).catch(() => {});
  } catch {
    /* The guide also works offline or with browser storage restricted. */
  }
}
export function useGuideTracking() {
  useEffect(() => {
    let last = "";
    function view() {
      if (document.hidden) return;
      const id = chapterId();
      if (last !== id) trackGuide("Viewed chapter", id);
      else if (location.hash.includes("-")) trackGuide("Opened section", id);
      last = id;
    }
    const visible = () => {
      if (!document.hidden && chapterId() !== last) view();
    };
    const timer = setTimeout(view, 0);
    window.addEventListener("hashchange", view);
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("hashchange", view);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
}
