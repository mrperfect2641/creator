"use client";
import { track, useVisit, trafficNotice } from "@/lib/traffic";

import { useState, useEffect, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  ArrowRight,
  Phone,
  Video,
  Link2,
  LockKeyhole,
  Share2,
  Check,
} from "lucide-react";
import { Avatar, Button, Modal } from "./ui";
import { fontFamily, money } from "@/lib/model";
import { api } from "@/lib/client";
import {
  starter,
  bookingFor,
  siteFor,
  urlSchema,
  type PageData,
} from "@/lib/site";
import "./creator-page.css";

export function CreatorPage({
  data,
  mode = "public",
}: {
  data: PageData;
  mode?: "public" | "draft" | "inline";
}) {
  const { profile: p, site, services } = data;
  useVisit(mode === "public" ? p.username : undefined, "landing");
  const clickBooking = () => {
    if (mode === "public") track(p.username, "click");
  };
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (mode !== "public") return;
    const refresh = () => router.refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [router, mode]);
  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => setCopied(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [copied]);
  async function share() {
    const url = location.origin + siteFor(p.username);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy this website address", url);
    }
  }
  const links = site.links.filter(
    (l) => l.label.trim() && urlSchema.safeParse(l.url).success,
  );
  const topics = (site.topics.trim() || starter.topics)
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const cover = site.cover;
  const booking = bookingFor(p.username);
  const target = mode === "inline" ? "_blank" : undefined;
  const [filter, setFilter] = useState("All");
  const [pinned, setPinned] = useState(false);
  const [photo, setPhoto] = useState<number>();
  const [message, setMessage] = useState<string>();
  const portrait = p.photo || "/person1.jpg";
  const gallery = site.gallery.length
    ? site.gallery
    : [
        portrait,
        "/morning.svg",
        "/wellness.jpg",
        "/balance.svg",
        "/sunset.svg",
      ];
  const posts: typeof site.posts = site.posts.length
    ? site.posts
    : starter.posts;
  const plans = site.plans.length ? site.plans : starter.plans;
  const live = site.live.trim() || starter.live;
  const visible = posts
    .map((post, i) => ({ ...post, i }))
    .filter(
      (post) =>
        (filter === "All" || post.members === (filter === "Members only")) &&
        (!pinned || post.pinned),
    );
  function action(
    label: React.ReactNode,
    url: string,
    enquiry: string,
    className = "site-cta",
  ) {
    return urlSchema.safeParse(url).success ? (
      <a
        className={className}
        href={url}
        target="_blank"
        rel="noopener noreferrer ugc"
      >
        {label}
      </a>
    ) : (
      <button
        type="button"
        className={className}
        onClick={() => setMessage(enquiry)}
      >
        {label}
      </button>
    );
  }
  return (
    <div
      className={"creator-site " + (mode === "inline" ? "web-preview" : "")}
      style={
        { "--accent": p.color, fontFamily: fontFamily(p.font) } as CSSProperties
      }
    >
      <div className="site-shell">
        <header className="site-top">
          <i aria-hidden="true" />
          creators.app/{p.username}
          {mode === "public" ? (
            <button onClick={share}>
              {copied ? <Check /> : <Share2 />}
              {copied ? "Copied" : "Share"}
            </button>
          ) : (
            <span>Preview</span>
          )}
        </header>
        <div className="site-columns">
          <div className="site-stack">
            <section className="site-card site-hero">
              <div
                className="cover"
                data-pattern={cover === "gradient"}
                style={{ backgroundColor: p.color }}
              >
                {(cover === "wellness" ||
                  cover.startsWith("data:image/jpeg;")) && (
                  <img
                    alt=""
                    src={cover === "wellness" ? "/wellness.jpg" : cover}
                  />
                )}
              </div>
              <Avatar name={p.first} src={portrait} size={64} />
              <h1>
                {p.first} {p.last}
              </h1>
              <p>@{p.username}</p>
              {site.headline.trim() && <strong>{site.headline}</strong>}
              {(site.about.trim() || !site.headline.trim()) && (
                <p>{site.about.trim() || starter.bio}</p>
              )}
              <div className="site-contact">
                {action("Send enquiry", "", "")}
                {action(
                  "Connect",
                  site.connect,
                  "Hi " + p.first + ", I’d love to connect.",
                  "site-connect",
                )}
              </div>
              {site.showTopics && (
                <>
                  <strong>Highlights</strong>
                  <p>{topics.join(" · ")}</p>
                </>
              )}
            </section>
            {links.length > 0 && (
              <section className="site-card">
                <strong>Links</strong>
                {links.map((l, i) => (
                  <a
                    className="site-row"
                    key={i}
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer ugc"
                  >
                    <Link2 size={15} />
                    <span>{l.label}</span>
                    <ArrowUpRight size={15} />
                  </a>
                ))}
              </section>
            )}
          </div>
          <section className="site-card site-feed">
            <div className="site-filters">
              {["All", "Members only", "Public"].map((f) => (
                <button
                  key={f}
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="site-sort">
              <button aria-pressed={!pinned} onClick={() => setPinned(false)}>
                Recent
              </button>{" "}
              ·{" "}
              <button aria-pressed={pinned} onClick={() => setPinned(true)}>
                Pinned
              </button>
            </div>
            {!visible.length && (
              <p>
                No matching posts.{" "}
                <button
                  className="underline"
                  onClick={() => {
                    setPinned(false);
                    setFilter("All");
                  }}
                >
                  Show all
                </button>
              </p>
            )}
            {visible.map(({ text, members, i, updated }) => {
              const body =
                text.trim() || starter.posts[i]?.text || "New update";
              return (
                <article key={i}>
                  {i === 0 && site.showGallery && (
                    <div
                      className="site-gallery"
                      data-count={Math.min(gallery.length, 5)}
                    >
                      {gallery.slice(0, 5).map((src, n) => (
                        <button
                          key={n}
                          aria-label={"Open image " + (n + 1)}
                          onClick={() => setPhoto(n)}
                        >
                          <img alt="" src={src} />
                          {n === 4 && gallery.length > 5 && (
                            <b>+{gallery.length - 4}</b>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                  {members ? (
                    <button
                      className="site-teaser"
                      onClick={() =>
                        setMessage(
                          "I’d like access to “" + body.slice(0, 150) + "”.",
                        )
                      }
                    >
                      {body} <LockKeyhole size={12} />
                    </button>
                  ) : i === 0 ? (
                    <h2>{body}</h2>
                  ) : (
                    <p>{body}</p>
                  )}
                  {updated ? (
                    <time dateTime={new Date(updated).toISOString()}>
                      {new Date(updated).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        timeZone: "UTC",
                      })}
                    </time>
                  ) : i < 2 ? (
                    <small>{i === 0 ? "2h ago" : "5h ago"}</small>
                  ) : null}
                </article>
              );
            })}
          </section>
          <div className="site-stack">
            {(site.showPlans || site.showLive) && (
              <section className="site-card">
                {site.showLive &&
                  action(
                    <>
                      <Video size={23} />
                      {live}
                    </>,
                    site.liveUrl,
                    "I’d like to join " + live + ".",
                    "site-live",
                  )}
                {site.showPlans && (
                  <>
                    <strong>Subscriptions</strong>
                    {plans.map(({ name, price, url }, i) => {
                      const label =
                        name.trim() ||
                        starter.plans[i]?.name ||
                        "Plan " + (i + 1);
                      return (
                        <div key={i} className="site-plan">
                          <p>
                            {label} · {money(price)} / month
                          </p>
                          {action(
                            "Subscribe",
                            url,
                            "I’m interested in subscribing to " +
                              label +
                              " (" +
                              money(price) +
                              " / month). Please send me details.",
                          )}
                        </div>
                      );
                    })}
                  </>
                )}
              </section>
            )}
            {services.length > 0 && (
              <section className="site-card">
                <strong>Book a call</strong>
                {services.map((s) => (
                  <a
                    key={s.type}
                    className="site-row"
                    onClick={clickBooking}
                    href={booking + "?service=" + s.type.toLowerCase()}
                    target={target}
                    rel="noopener"
                  >
                    {s.type === "Voice" ? (
                      <Phone size={15} />
                    ) : (
                      <Video size={15} />
                    )}
                    <span>
                      {s.type} call · {s.duration} min
                    </span>
                    {money(s.price)}
                    <ArrowRight size={14} />
                  </a>
                ))}
                <a
                  className="site-cta"
                  target={target}
                  rel="noopener"
                  onClick={clickBooking}
                  href={booking}
                >
                  {site.button.trim() || "Book a 1:1 call"}
                  <ArrowUpRight size={15} />
                </a>
              </section>
            )}
          </div>
        </div>
      </div>
      {mode === "public" && (
        <small className="block text-center mx-auto mt-5 max-w-2xl px-5">
          {trafficNotice}
        </small>
      )}
      {photo !== undefined && gallery[photo] && (
        <Modal
          title={"Image " + (photo + 1) + " of " + gallery.length}
          close={() => setPhoto(undefined)}
        >
          <img
            className="site-full"
            src={gallery[photo]}
            alt={"Gallery image " + (photo + 1)}
          />
          {gallery.length > 1 && (
            <div className="actions">
              <Button
                variant="outline"
                onClick={() =>
                  setPhoto((photo + gallery.length - 1) % gallery.length)
                }
              >
                Previous
              </Button>
              <Button onClick={() => setPhoto((photo + 1) % gallery.length)}>
                Next
              </Button>
            </div>
          )}
        </Modal>
      )}
      {message !== undefined && (
        <Enquiry
          username={p.username}
          initial={message}
          preview={mode !== "public"}
          close={() => setMessage(undefined)}
        />
      )}
    </div>
  );
}
function Enquiry({
  username,
  initial,
  preview,
  close,
}: {
  username: string;
  initial: string;
  preview: boolean;
  close: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [sent, setSent] = useState(false);
  return (
    <Modal
      title={sent ? "Enquiry sent" : "Contact @" + username}
      locked={busy}
      close={close}
    >
      {sent ? (
        <p>Your message is in the creator’s inbox.</p>
      ) : (
        <form
          className="studio-fields"
          onSubmit={async (e) => {
            e.preventDefault();
            if (preview || busy) return;
            const values = new FormData(e.currentTarget);
            setBusy(true);
            setError("");
            try {
              await api("enquiry", {
                username,
                email: values.get("email"),
                message: values.get("message"),
              });
              setSent(true);
            } catch (err) {
              setError(
                err instanceof Error ? err.message : "Please try again.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <p>
            {preview
              ? "Preview only. Visitors can send enquiries on your published site."
              : "The creator can reply by email. Sending an enquiry doesn’t start a subscription or charge you."}
          </p>
          <label className="site-field">
            Your email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={200}
            />
          </label>
          <label className="site-field">
            Message
            <textarea
              name="message"
              rows={5}
              required
              maxLength={800}
              defaultValue={initial}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <Button type="submit" disabled={preview} busy={busy}>
            Send message
          </Button>
        </form>
      )}
    </Modal>
  );
}
export function DraftPreview() {
  const [data, setData] = useState<PageData>(),
    [timeout, setTimeoutMessage] = useState(false);
  useEffect(() => {
    const key = location.hash.slice(1);
    if (!key || !window.BroadcastChannel) {
      setTimeoutMessage(true);
      return;
    }
    const channel = new BroadcastChannel("site-preview-" + key);
    channel.onmessage = (e) => {
      if (e.data?.profile) setData(e.data);
    };
    channel.postMessage("ready");
    const timer = setTimeout(() => setTimeoutMessage(true), 3000);
    return () => {
      clearTimeout(timer);
      channel.close();
    };
  }, []);
  if (!data)
    return (
      <div className="loading">
        {timeout
          ? "Preview expired. Open a new preview from the website editor."
          : "Opening preview…"}
      </div>
    );
  return <CreatorPage data={data} mode="draft" />;
}
