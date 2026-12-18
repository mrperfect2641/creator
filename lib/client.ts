import { create } from "zustand";
import { toast } from "sonner";
import type { Workspace } from "./model";
import { bookingFor, siteFor } from "./site";
export async function openGoogle(mode: "signin" | "signup" | "link") {
  const res = await fetch("/api/google?mode=" + mode, { method: "POST" });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.url)
    throw Error(data?.error || "Could not start Google sign-in. Try again.");
  location.assign(data.url);
}
export const googleErrors: Record<string, string> = {
  expired: "Your Google sign-in expired. Please try again.",
  cancelled: "Google sign-in was cancelled. You can try again or use email.",
  failed: "Google sign-in failed. Please try again or use email.",
  unverified: "Choose a Google account with a verified email.",
  mismatch: "Choose the Google account that matches your creator email.",
  link: "Sign in with your password first, then choose Connect Google in your account menu.",
  missing:
    "User does not exist. Choose Join as a Creator to sign up with Google.",
};
export async function api<T = Workspace>(
  action: string,
  data: object = {},
): Promise<T> {
  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...data }),
  });
  const out = await res.json();
  if (!res.ok) throw Error(out.error || "Connection interrupted. Try again.");
  return out;
}
export type View =
  | "bookings"
  | "home"
  | "history"
  | "availability"
  | "pricing"
  | "welcome"
  | "profile"
  | "customize"
  | "analytics"
  | "wallet"
  | "brands"
  | "messages"
  | "automation"
  | "posts"
  | "learn";
export const accountCreatedKey = "account-created";
type Store = {
  w: Workspace | null;
  view: View;
  created: boolean;
  now: number;
  guard: ((v: View) => void) | null;
  nav: (v: View) => void;
  go: (v: View, replace?: boolean) => void;
  mutate: (a: string, d?: object) => Promise<Workspace>;
  load: () => Promise<void>;
  busy: boolean;
};
let revision = 0;
export const useApp = create<Store>((set, get) => ({
  w: null,
  view: "bookings",
  created: false,
  now: Date.now(),
  guard: null,
  busy: false,
  nav(view) {
    const g = get().guard;
    if (g && get().view !== view) g(view);
    else get().go(view);
  },
  go(view, replace = false) {
    set({ view });
    const link = "/?view=" + view;
    if (location.search !== link.slice(1))
      history[replace ? "replaceState" : "pushState"]({}, "", link);
    window.scrollTo({ top: 0 });
  },
  async mutate(action, data = {}) {
    if (get().busy) throw Error("Please wait for the current action.");
    revision++;
    set({ busy: true });
    try {
      const w = await api(action, data);
      if (action === "logout") sessionStorage.removeItem(accountCreatedKey);
      set({
        w: action === "logout" ? null : w,
        created: action === "logout" ? false : get().created,
        now: Date.now(),
      });
      return w;
    } finally {
      revision++;
      set({ busy: false });
    }
  },
  async load() {
    const v = revision;
    if (get().busy) return;
    const w = await api<Workspace | null>("load");
    if (
      revision === v &&
      (get().w?.version !== w?.version ||
        get().w?.profile?.username !== w?.profile?.username)
    )
      set({ w });
  },
}));
export function useWorkspace() {
  return useApp((s) => s.w)!;
}
export function report(e: unknown) {
  toast.error(
    e instanceof Error ? e.message : "Something went wrong. Try again.",
  );
}
export const linkFor = bookingFor;
export async function copyLink(name: string, site = false) {
  const link = location.origin + (site ? siteFor(name) : linkFor(name));
  try {
    await navigator.clipboard.writeText(link);
    toast.success(site ? "Website link copied" : "Booking link copied");
  } catch {
    window.prompt(
      site ? "Copy your website link" : "Copy your booking link",
      link,
    );
  }
}
