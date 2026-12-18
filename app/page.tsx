"use client";
import { useEffect, useState } from "react";
import { MotionConfig, motion, AnimatePresence } from "motion/react";
import { Toaster, toast } from "sonner";
import {
  useApp,
  type View,
  report,
  googleErrors,
  accountCreatedKey,
} from "@/lib/client";
import { Shell } from "@/components/shell";
import { Activity } from "@/components/activity";
import { Bookings, Reminder } from "@/components/bookings";
import { Settings } from "@/components/settings";
import { Welcome, Profile, AccountCreated } from "@/components/onboarding";
import { Customize } from "@/components/site-editor";
import { Extras } from "@/components/extras";
import { Brand, Button } from "@/components/ui";
function current() {
  const params = new URLSearchParams(location.search);
  return (
    params.has("reset") ? "welcome" : params.get("view") || "bookings"
  ) as View;
}
export default function Page() {
  const [ready, setReady] = useState(false),
    [error, setError] = useState(false);
  const { w, view, load, created } = useApp();
  useEffect(() => {
    let mounted = true;
    function back() {
      const dest = current(),
        { guard, view } = useApp.getState();
      if (guard && view !== dest) {
        history.pushState({}, "", "/?view=" + view);
        guard(dest);
      } else useApp.setState({ view: dest });
    }
    load()
      .then(() => {
        if (mounted) {
          back();
          const params = new URLSearchParams(location.search);
          const result = params.get("google");
          if (result && params.get("view") === "bookings") {
            if (result === "created")
              sessionStorage.setItem(accountCreatedKey, "1");
            else if (result === "linked")
              toast.success("Google account connected.");
            else toast.error(googleErrors[result] ?? googleErrors.failed);
            history.replaceState({}, "", "/?view=bookings");
          }
          if (sessionStorage.getItem(accountCreatedKey) === "1")
            useApp.setState({ created: true });
          setReady(true);
        }
      })
      .catch(() => setError(true));
    let ticks = 0;
    const timer = setInterval(() => {
      useApp.setState({ now: Date.now() });
      if (++ticks % 12 === 0 && !document.hidden) load().catch(() => {});
    }, 1000);
    const refresh = () => load().catch(report);
    window.addEventListener("focus", refresh);
    window.addEventListener("popstate", back);
    return () => {
      mounted = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("popstate", back);
    };
  }, [load]);
  if (!ready)
    return (
      <div className="loading">
        <Brand />
        {error ? (
          <Button onClick={() => location.reload()}>Retry connection</Button>
        ) : (
          <span className="loader" />
        )}
      </div>
    );
  const needsProfile = !!w && !w.profile;
  const page =
    !w || view === "welcome" || needsProfile
      ? "welcome"
      : view === "profile"
        ? "profile"
        : view;
  const settings = page === "pricing" || page === "availability";
  return (
    <MotionConfig reducedMotion="user">
      {w && !w.demo && <Activity page={needsProfile ? "onboarding" : page} />}
      <Toaster position="bottom-center" richColors duration={4000} />
      {page === "welcome" ? (
        <>
          <Welcome />
          {needsProfile && (created ? <AccountCreated /> : <Profile />)}
        </>
      ) : page === "profile" ? (
        <Profile />
      ) : page === "customize" ? (
        <Customize />
      ) : (
        <Shell>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={settings ? "settings" : page}
              initial={{ opacity: 0, y: 7 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              {settings ? (
                <Settings />
              ) : page === "bookings" || page === "history" ? (
                <Bookings />
              ) : (
                <Extras />
              )}
            </motion.div>
          </AnimatePresence>
          <Reminder />
        </Shell>
      )}
    </MotionConfig>
  );
}
