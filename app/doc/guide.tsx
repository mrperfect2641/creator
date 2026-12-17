"use client";
import { useState, useEffect, useRef } from "react";
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  UserRound,
  Palette,
  CalendarDays,
  IndianRupee,
  Link2,
  Inbox,
  BriefcaseBusiness,
  MessageCircle,
  Video,
  House,
  ChartNoAxesCombined,
  Wallet,
  LifeBuoy,
  Search,
  Check,
  Lightbulb,
  ZoomIn,
  ZoomOut,
  Menu,
  ChevronRight,
  Copy,
} from "lucide-react";
import { Brand, Modal } from "@/components/ui";
import { chapters, type Section } from "./chapters";
import { trackGuide, useGuideTracking } from "./tracking";
const icons = [
  BookOpen,
  UserRound,
  Palette,
  CalendarDays,
  IndianRupee,
  Link2,
  Inbox,
  BriefcaseBusiness,
  MessageCircle,
  Video,
  House,
  ChartNoAxesCombined,
  Wallet,
  LifeBuoy,
];
const checklist = [
  ["profile", "Complete profile"],
  ["website", "Review website"],
  ["hours", "Save availability"],
  ["pricing", "Check pricing"],
  ["share", "Test booking link"],
];
const storage = "creator-guide-checklist-v1";
const sectionId = (id: string, i: number) => id + "-" + (i + 1);
const groups = Array.from(new Set(chapters.map((c) => c.group)));
const images: Record<string, [number, number]> = {
  analytics: [1128, 760],
  brand: [440, 700],
  editor: [1400, 860],
  guest: [970, 640],
  home: [1400, 860],
  hours: [1110, 825],
  links: [353, 342],
  lobby: [560, 496],
  messages: [1128, 865],
  payment: [440, 514],
  pricing: [1110, 852],
  profile: [440, 562],
  requests: [698, 859],
  setup: [1074, 411],
  signup: [480, 392],
  wallet: [1120, 850],
};
function Illustration({
  image: [id, caption],
}: {
  image: NonNullable<Section["image"]>;
}) {
  const [open, setOpen] = useState(false),
    [zoom, setZoom] = useState(false);
  const [width, height] = images[id];
  const picture = (
    <img
      src={"/guide/" + id + ".webp"}
      width={width}
      height={height}
      alt={caption}
      loading="lazy"
    />
  );
  return (
    <figure>
      <button
        className="gd-shot"
        aria-label={"Enlarge screenshot. " + caption}
        onClick={() => {
          setOpen(true);
          trackGuide("Opened screenshot");
          setZoom(false);
        }}
      >
        {picture}
        <span>
          <ZoomIn size={18} />
        </span>
      </button>
      <figcaption>{caption}</figcaption>
      {open && (
        <Modal
          title="Screenshot"
          className="gd-lightbox"
          close={() => setOpen(false)}
        >
          <button className="gd-zoom" onClick={() => setZoom(!zoom)}>
            {zoom ? <ZoomOut size={17} /> : <ZoomIn size={17} />}
            {zoom ? "Fit image" : "Zoom in"}
          </button>
          <div className={zoom ? "gd-expanded" : ""}>{picture}</div>
          <p>{caption}</p>
        </Modal>
      )}
    </figure>
  );
}
function useChecklist() {
  const [done, setDone] = useState<string[]>([]);
  const [local, setLocal] = useState(true);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storage) || "[]");
      if (Array.isArray(saved))
        setDone(
          checklist.map(([key]) => key).filter((key) => saved.includes(key)),
        );
    } catch {
      setLocal(false);
    }
  }, []);
  return { done, setDone, local, setLocal };
}
function Checklist({
  done,
  setDone,
  local,
  setLocal,
}: ReturnType<typeof useChecklist>) {
  return (
    <div className="gd-check">
      <div>
        <strong>Setup checklist</strong>
        <span>
          {done.length} / {checklist.length}
        </span>
      </div>
      <progress
        value={done.length}
        max={checklist.length}
        aria-label="Setup checklist progress"
      />
      {checklist.map(([id, label]) => (
        <div key={id}>
          <input
            aria-label={label}
            type="checkbox"
            checked={done.includes(id)}
            onChange={() => {
              const next = done.includes(id)
                ? done.filter((k) => k !== id)
                : [...done, id];
              setDone(next);
              trackGuide(
                next.includes(id)
                  ? "Checked setup step"
                  : "Unchecked setup step",
                id,
              );
              try {
                localStorage.setItem(storage, JSON.stringify(next));
              } catch {
                setLocal(false);
              }
            }}
          />
          <a href={"#" + id}>{label}</a>
        </div>
      ))}
      <small>
        {local
          ? "Tick items as you go. Saved in this browser."
          : "Changes last until you leave the guide."}
      </small>
    </div>
  );
}
function SearchGuide({ close }: { close: () => void }) {
  function select(href: string) {
    trackGuide("Selected search result", href.slice(1).split("-")[0]);
    close();
  }
  const [query, setQuery] = useState("");
  const words = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(
      (word) =>
        word &&
        ![
          "i",
          "how",
          "can",
          "do",
          "my",
          "the",
          "a",
          "to",
          "is",
          "where",
          "on",
          "for",
          "in",
        ].includes(word),
    );
  const results = chapters
    .flatMap((c) =>
      c.sections.map((s, i) => ({
        title: s.title,
        chapter: c.title,
        href: "#" + sectionId(c.id, i),
        text: [
          c.title,
          c.intro,
          s.title,
          ...s.steps,
          s.note,
          ...(s.keywords || []),
        ]
          .join(" ")
          .toLowerCase(),
      })),
    )
    .filter((r) => words.every((word) => r.text.includes(word)))
    .sort(
      (a, b) =>
        words.filter((w) => b.title.toLowerCase().includes(w)).length -
        words.filter((w) => a.title.toLowerCase().includes(w)).length,
    );
  return (
    <Modal title="Search the guide" className="gd-searchbox" close={close}>
      <input
        type="search"
        autoFocus
        placeholder="Try “refund” or “weekly hours”"
        aria-label="Search topics"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && results[0]) {
            e.preventDefault();
            location.hash = results[0].href;
            select(results[0].href);
          }
        }}
      />
      <p aria-live="polite">
        {results.length
          ? results.length + " matching sections"
          : "No matches. Try a shorter phrase or a button name."}
      </p>
      <div>
        {results.map((r) => (
          <a key={r.href} href={r.href} onClick={() => select(r.href)}>
            <span>{r.chapter}</span>
            <strong>{r.title}</strong>
            <ChevronRight size={16} />
          </a>
        ))}
      </div>
    </Modal>
  );
}
export default function Guide() {
  useGuideTracking();
  const [hash, setHash] = useState("start"),
    [modal, setModal] = useState<"topics" | "search" | null>(null),
    [copy, setCopy] = useState("");
  const progress = useChecklist();
  useEffect(() => {
    if (modal === "search") trackGuide("Opened search");
  }, [modal]);
  const heading = useRef<HTMLHeadingElement>(null);
  const index = Math.max(
      0,
      chapters.findIndex((c) => c.id === hash.split("-")[0]),
    ),
    item = chapters[index];
  const previous = chapters[index - 1],
    next = chapters[index + 1];
  useEffect(() => {
    const sync = () => setHash(location.hash.slice(1) || "start");
    const keys = (event: KeyboardEvent) => {
      if (
        document.querySelector("[role=dialog]") ||
        event.target instanceof HTMLInputElement
      )
        return;
      if (
        event.key === "/" ||
        ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k")
      ) {
        event.preventDefault();
        setModal("search");
      }
    };
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("keydown", keys);
    };
  }, []);
  useEffect(() => {
    document.title = item.title + " · Creator guide";
    setCopy("");
    const frame = requestAnimationFrame(() => {
      const section = document.getElementById(hash);
      if (section?.matches(".gd-section")) {
        section.focus({ preventScroll: true });
        section.scrollIntoView({ behavior: "instant" });
      } else {
        window.scrollTo({ top: 0, behavior: "instant" });
        heading.current?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, item]);
  const list = (
    <nav aria-label="Guide chapters" className="gd-list">
      {groups.map((group) => (
        <div key={group}>
          <h3>{group}</h3>
          {chapters.map((c, i) => {
            const Icon = icons[i];
            return c.group === group ? (
              <a
                key={c.id}
                href={"#" + c.id}
                aria-current={c === item ? "page" : undefined}
                onClick={() => setModal(null)}
              >
                <Icon size={17} />
                {c.title}
              </a>
            ) : null;
          })}
        </div>
      ))}
    </nav>
  );
  return (
    <div className="gd">
      <header className="gd-header">
        <div>
          <button
            className="gd-menu"
            aria-label="Browse topics"
            onClick={() => setModal("topics")}
          >
            <Menu size={21} />
          </button>
          <a href="/doc" className="gd-logo">
            <Brand />
            <span>Creator guide</span>
          </a>
          <button
            className="gd-search"
            aria-label="Search the guide"
            onClick={() => setModal("search")}
          >
            <Search size={17} />
            <span>Search the guide</span>
            <kbd>/</kbd>
          </button>
          <a
            className="gd-app"
            onClick={() => trackGuide("Opened app")}
            href="/?view=home"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open app <ArrowUpRight size={16} />
          </a>
        </div>
      </header>
      <div className="gd-grid">
        <aside className="gd-left">{list}</aside>
        <main className="gd-article" key={item.id}>
          <div className="gd-path">
            <span>{item.group}</span>
            <ChevronRight size={14} />
            Guide {index + 1} of {chapters.length}
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(location.href);
                  trackGuide("Copied guide link");
                  setCopy("Copied");
                  setTimeout(() => setCopy(""), 2000);
                } catch {
                  window.prompt("Copy this link", location.href);
                }
              }}
            >
              {copy ? <Check size={15} /> : <Copy size={15} />}
              {copy || "Copy link"}
            </button>
          </div>
          <h1 tabIndex={-1} ref={heading}>
            {item.title}
          </h1>
          <p className="gd-intro">{item.intro}</p>
          {index === 0 && (
            <div className="gd-mobile-check">
              <Checklist {...progress} />
            </div>
          )}
          {item.sections.map((section, i) => (
            <section
              key={section.title}
              tabIndex={-1}
              className="gd-section"
              id={sectionId(item.id, i)}
            >
              <h2>{section.title}</h2>
              <ol>
                {section.steps.map((step, j) => (
                  <li key={j}>
                    <span>{j + 1}</span>
                    <div>
                      {step
                        .split("**")
                        .map((part, k) =>
                          k % 2 ? <strong key={k}>{part}</strong> : part,
                        )}
                    </div>
                  </li>
                ))}
              </ol>
              {section.image && <Illustration image={section.image} />}
              {section.note && (
                <div className="gd-note">
                  <Lightbulb size={20} />
                  <p>{section.note}</p>
                </div>
              )}
            </section>
          ))}
          {item.view && (
            <a
              className="gd-try"
              onClick={() => trackGuide("Opened app")}
              target="_blank"
              rel="noopener noreferrer"
              href={"/?view=" + item.view}
            >
              Open{" "}
              {item.view === "customize"
                ? "website editor"
                : item.view === "availability"
                  ? "availability settings"
                  : item.view}{" "}
              <ArrowUpRight size={16} />
            </a>
          )}
          <p className="gd-privacy">
            We count guide views and interactions. Signed-in activity is linked
            to your account. Search text stays in this browser.
          </p>
          <footer>
            {previous && (
              <a href={"#" + previous.id}>
                <ArrowLeft size={18} />
                <div>
                  <small>Previous</small>
                  {previous.title}
                </div>
              </a>
            )}
            <a href={"#" + (next?.id || "start")}>
              <div>
                <small>{next ? "Next guide" : "Back to start"}</small>
                {next?.title || chapters[0].title}
              </div>
              <ArrowRight size={18} />
            </a>
          </footer>
        </main>
        <aside className="gd-right">
          <h3>On this page</h3>
          {item.sections.map((s, i) => (
            <a key={i} href={"#" + sectionId(item.id, i)}>
              {s.title}
            </a>
          ))}
          <Checklist {...progress} />
          <a href="#help" className="gd-help">
            <LifeBuoy size={16} />
            Troubleshooting
          </a>
        </aside>
      </div>
      {modal === "search" && <SearchGuide close={() => setModal(null)} />}
      {modal === "topics" && (
        <Modal
          title="Browse topics"
          className="gd-topics"
          close={() => setModal(null)}
        >
          {list}
        </Modal>
      )}
    </div>
  );
}
