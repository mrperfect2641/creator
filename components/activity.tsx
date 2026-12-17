"use client";
import { useEffect } from "react";
import { pages, controls } from "@/lib/activity";
import { api } from "@/lib/client";

export function Activity({ page }: { page: string }) {
  useEffect(() => {
    if (!pages.some((p) => p === page)) return;
    function send(label?: string, area?: string) {
      void api("activity", { page, label, area }).catch(() => {});
    }
    let visible = false;
    function onVisible() {
      if (document.hidden) {
        visible = false;
        return;
      }
      if (!visible) {
        visible = true;
        send();
      }
    }
    const timer = window.setTimeout(onVisible, 0);
    function click(e: MouseEvent) {
      if (!e.isTrusted || !(e.target instanceof Element)) return;
      const el = e.target.closest(
        "button,a,[role=button],[role=switch],[role=tab],[role=option],select,input[type=checkbox]",
      );
      if (!el || el.closest("[data-private]")) return;
      const label =
        controls.find(
          (c) =>
            c === el.getAttribute("aria-label") ||
            c === el.getAttribute("title") ||
            c === el.textContent?.trim(),
        ) ??
        (el.matches(".more")
          ? "More options"
          : el.matches(".account")
            ? "Account menu"
            : undefined) ??
        (el.matches("a")
          ? "Link"
          : el.matches("[role=option]")
            ? "Option"
            : el.matches("[role=switch]")
              ? "Switch"
              : el.matches("[role=tab]")
                ? "Tab"
                : el.matches("select")
                  ? "Select"
                  : el.matches("input")
                    ? "Checkbox"
                    : "Button");
      const area = el.closest("[role=dialog]")
        ? "Dialog"
        : el.closest("aside,nav,.sidebar")
          ? "Navigation"
          : el.closest("header")
            ? "Header"
            : el.closest("[role=listbox],[role=menu]")
              ? "Menu"
              : "Workspace";
      send(label, area);
    }
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("click", click, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("click", click, true);
    };
  }, [page]);
  return null;
}
