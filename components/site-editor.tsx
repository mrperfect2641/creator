import { useEffect, useState, useRef, useMemo, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowUp,
  ArrowDown,
  Trash2,
  Copy,
  Check,
  ImagePlus,
  Monitor,
  Smartphone,
  Plus,
  Palette,
  UserRound,
  Link2,
  Inbox,
  Video,
  Images,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace, useApp, copyLink, report } from "@/lib/client";
import { fontFamily, websiteFonts } from "@/lib/model";
import {
  blankSite,
  starter,
  pageData,
  siteSchema,
  siteFor,
  bookingFor,
  type Site,
} from "@/lib/site";
import { CreatorPage } from "./creator-page";
import { Button, Modal } from "./ui";

async function resize(file: File, gallery = false) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 8 * 1024 * 1024
  )
    throw Error("Choose a JPG, PNG or WebP up to 8 MB.");
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = gallery
      ? Math.max(
          1,
          Math.round(
            (750 * bitmap.width) / Math.max(bitmap.width, bitmap.height),
          ),
        )
      : 1050;
    canvas.height = gallery
      ? Math.max(
          1,
          Math.round(
            (750 * bitmap.height) / Math.max(bitmap.width, bitmap.height),
          ),
        )
      : 700;
    const ctx = canvas.getContext("2d")!;
    const scale = Math.max(
      canvas.width / bitmap.width,
      canvas.height / bitmap.height,
    );
    const width = bitmap.width * scale,
      height = bitmap.height * scale;
    ctx.drawImage(
      bitmap,
      (canvas.width - width) / 2,
      (canvas.height - height) / 2,
      width,
      height,
    );
    for (const q of [0.88, 0.74, 0.55, 0.4]) {
      const jpeg = canvas.toDataURL("image/jpeg", q);
      if (jpeg.length <= (gallery ? 95000 : 480000)) return jpeg;
    }
    throw Error("Try a smaller or less detailed image.");
  } finally {
    bitmap.close();
  }
}
const tabs = [
  ["Design", Palette],
  ["Content", UserRound],
  ["Links", Link2],
  ["Feed", Images],
  ["Offers", Video],
  ["Inbox", Inbox],
] as const;
export function Customize() {
  const w = useWorkspace(),
    p = w.profile!,
    { go, mutate, busy } = useApp();
  const [base, setBase] = useState(() => ({
    site: siteSchema.parse(w.site ?? blankSite()),
    theme: { color: p.color, font: p.font },
    revision: w.siteRevision ?? "",
    username: p.username,
  }));
  const draftKey = "site-draft:" + base.username;
  const [restored] = useState(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(draftKey) ?? "null");
      if (stored?.revision === base.revision)
        return { ...stored, site: { ...base.site, ...stored.site } } as Pick<
          typeof base,
          "site" | "theme"
        > & { key: string };
    } catch {
      /* Storage may be unavailable in a private tab. */
    }
    return null;
  });
  const [site, setSite] = useState(restored?.site ?? base.site),
    [theme, setTheme] = useState(restored?.theme ?? base.theme),
    [tab, setTab] = useState(() =>
      new URLSearchParams(location.search).get("tab") === "inbox"
        ? "Inbox"
        : "Design",
    ),
    [phone, setPhone] = useState(false),
    [discard, setDiscard] = useState(false),
    [uploading, setUploading] = useState(false);
  const [key] = useState(() => restored?.key ?? crypto.randomUUID());
  const channel = useRef<BroadcastChannel | null>(null);
  const draft = pageData({ ...p, ...theme }, site, w.ready, w.config.services);
  const latest = useRef(draft);
  const live = w.site?.published ?? w.ready;
  const dirty = useMemo(
    () =>
      JSON.stringify([site, theme]) !== JSON.stringify([base.site, base.theme]),
    [site, theme, base],
  );
  function forget() {
    try {
      sessionStorage.removeItem(draftKey);
    } catch {
      /* No local draft. */
    }
  }
  useEffect(() => {
    if (!dirty) {
      forget();
      return;
    }
    try {
      sessionStorage.setItem(
        draftKey,
        JSON.stringify({ site, theme, key, revision: base.revision }),
      );
    } catch {
      /* Keep the in-memory draft. */
    }
  }, [dirty, site, theme, key, base.revision]);
  const first = !w.site && !w.ready;
  const patch = (part: Partial<Site>) =>
    setSite((prev) => ({ ...prev, ...part }));
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!window.BroadcastChannel) return;
    const bc = new BroadcastChannel("site-preview-" + key);
    channel.current = bc;
    bc.onmessage = (e) => {
      if (e.data === "ready") bc.postMessage(latest.current);
    };
    return () => {
      channel.current = null;
      bc.close();
    };
  }, [key]);
  useEffect(() => {
    latest.current = draft;
    const timer = setTimeout(() => channel.current?.postMessage(draft), 120);
    return () => clearTimeout(timer);
  }, [site, theme, p, w.ready, w.config]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    useApp.setState({ guard: () => setDiscard(true) });
    return () => {
      window.removeEventListener("beforeunload", warn);
      useApp.setState({ guard: null });
    };
  }, [dirty]);
  async function save() {
    const parsed = siteSchema.safeParse(
      site.showCalls
        ? site
        : { ...site, button: site.button.trim() || blankSite().button },
    );
    if (!parsed.success) {
      const issue = parsed.error.issues[0].path[0];
      if (issue === "plans" || issue === "liveUrl" || issue === "connect") {
        setTab("Offers");
        return toast.error(
          "Check your HTTPS links and whole rupee prices (0–999999).",
        );
      }
      const link = parsed.error.issues[0].path[0] === "links";
      setTab(link ? "Links" : "Content");
      return toast.error(
        link
          ? "Give each link a title and a valid HTTPS address."
          : "Enter a call button label.",
      );
    }
    try {
      const saved = await mutate("site", {
        site: parsed.data,
        theme,
        revision: base.revision,
        username: base.username,
      });
      const updated = {
        ...base,
        site: saved.site!,
        revision: saved.siteRevision!,
        theme,
      };
      forget();
      setBase(updated);
      setSite(updated.site);
      toast.success(
        updated.site.published
          ? "Your website is live"
          : "Website saved privately",
      );
      if (first) go("bookings");
    } catch (error) {
      report(error);
    }
  }
  function move(i: number, step: number) {
    const links = site.links.slice();
    links.splice(i + step, 0, links.splice(i, 1)[0]);
    patch({ links });
  }
  const galleryInput = useRef<HTMLInputElement>(null);
  const toggle = (
    label: string,
    key: "showLive" | "showPlans" | "showTopics" | "showGallery",
  ) => (
    <label className="flex gap-2 items-center">
      <input
        type="checkbox"
        checked={site[key]}
        onChange={(e) => patch({ [key]: e.target.checked })}
      />
      {label}
    </label>
  );
  function updatePost(i: number, part: Partial<Site["posts"][number]>) {
    patch({
      posts: site.posts.map((post, n) =>
        i === n ? { ...post, ...part } : post,
      ),
    });
  }
  function updatePlan(i: number, part: Partial<Site["plans"][number]>) {
    patch({
      plans: site.plans.map((plan, n) =>
        i === n ? { ...plan, ...part } : plan,
      ),
    });
  }
  const field = (label: string, child: ReactNode) => (
    <label className="site-field">
      {label}
      {child}
    </label>
  );
  return (
    <main className="studio">
      <header className="studio-head">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            aria-label="Back to dashboard"
            onClick={() => (dirty ? setDiscard(true) : go("bookings"))}
          >
            <ArrowLeft />
          </Button>
          <div>
            <h1>Website editor</h1>
            <small>
              {dirty ? "Unsaved changes" : live ? "Published" : "Not published"}
            </small>
          </div>
        </div>
        <div className="studio-buttons">
          {first && (
            <Button
              variant="ghost"
              onClick={() => (dirty ? setDiscard(true) : go("bookings"))}
            >
              Skip to dashboard
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => {
              if (!channel.current)
                return toast.error("Use the inline preview in this browser.");
              window.open("/preview#" + key, "_blank", "noopener,noreferrer");
            }}
          >
            Preview <ArrowUpRight />
          </Button>
          <Button
            busy={busy}
            disabled={uploading || (!dirty && !!w.site)}
            onClick={save}
          >
            {first
              ? "Complete building the website"
              : site.published
                ? live
                  ? "Save changes"
                  : "Publish website"
                : live
                  ? "Unpublish website"
                  : "Save privately"}
          </Button>
        </div>
      </header>
      <div className="studio-layout">
        <aside className="studio-controls">
          <div className="studio-address">
            <div className="flex items-center gap-2">
              <strong className="truncate grow">
                {location.host}
                {siteFor(p.username)}
              </strong>
              {live && (
                <>
                  <Button
                    variant="icon"
                    aria-label="Copy website link"
                    onClick={() => copyLink(p.username, true)}
                  >
                    <Copy />
                  </Button>
                  <Button asChild variant="icon">
                    <a
                      aria-label="View live website"
                      title="View live website"
                      href={siteFor(p.username)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ArrowUpRight />
                    </a>
                  </Button>
                </>
              )}
            </div>
            <label>
              <input
                type="checkbox"
                disabled={busy}
                checked={site.published}
                onChange={(e) => patch({ published: e.target.checked })}
              />
              Public website
            </label>
            <small>
              {site.published
                ? "Anyone with your link can visit once you save."
                : "Your booking link stays independent."}
            </small>
          </div>
          <div className="studio-tabs">
            {tabs.map(([name, Icon]) => (
              <button
                key={name}
                aria-pressed={tab === name}
                onClick={() => setTab(name)}
              >
                <Icon size={15} />
                {name}
                {name === "Inbox" && !!w.enquiries?.length
                  ? " (" + w.enquiries.length + ")"
                  : ""}
              </button>
            ))}
          </div>
          <fieldset disabled={busy} className="studio-fields">
            {tab === "Design" ? (
              <>
                <h3>Cover image</h3>
                <div className="cover-options">
                  {(["gradient", "wellness", "plain"] as const).map(
                    (option, i) => (
                      <button
                        className={"cover-" + option}
                        key={option}
                        aria-label={["Waves", "Wellness", "Solid"][i]}
                        aria-pressed={site.cover === option}
                        style={{ backgroundColor: theme.color }}
                        disabled={uploading}
                        onClick={() => patch({ cover: option })}
                      />
                    ),
                  )}
                </div>
                <input
                  hidden
                  type="file"
                  ref={input}
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Cover file"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    setUploading(true);
                    try {
                      patch({ cover: await resize(file) });
                    } catch {
                      toast.error(
                        "Choose a valid JPG, PNG or WebP under 8 MB.",
                      );
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
                <Button
                  variant="outline"
                  busy={uploading}
                  onClick={() => input.current?.click()}
                >
                  <ImagePlus />
                  {site.cover.startsWith("data:")
                    ? "Replace cover"
                    : "Upload cover"}
                </Button>
                <small>Centered crop · 1050 × 700 recommended</small>
                <h3>Accent color</h3>
                <div className="studio-colors">
                  {[
                    "#6337e8",
                    "#1c1b21",
                    "#c54713",
                    "#cf2233",
                    "#087966",
                    "#245bbb",
                  ].map((color, i) => (
                    <button
                      key={color}
                      className="swatch"
                      aria-label={
                        ["Purple", "Charcoal", "Orange", "Red", "Teal", "Blue"][
                          i
                        ]
                      }
                      aria-pressed={theme.color === color}
                      style={{ background: color }}
                      onClick={() => setTheme({ ...theme, color })}
                    >
                      {color === theme.color && <Check size={18} />}
                    </button>
                  ))}
                </div>
                <h3>Font</h3>
                <div className="studio-fonts">
                  {websiteFonts.map((font) => (
                    <button
                      key={font}
                      className="font-option"
                      style={{ fontFamily: fontFamily(font) }}
                      aria-pressed={font === theme.font}
                      onClick={() => setTheme({ ...theme, font })}
                    >
                      Aa　{font}
                    </button>
                  ))}
                </div>
              </>
            ) : tab === "Content" ? (
              <>
                <h3>About you</h3>
                <small>
                  Your name, photo and username come from Edit profile. Blank
                  sections use the wellness template shown in the preview.
                </small>
                {field(
                  "Headline",
                  <input
                    maxLength={90}
                    value={site.headline}
                    placeholder="What do you do?"
                    onChange={(e) => patch({ headline: e.target.value })}
                  />,
                )}
                {field(
                  "Bio",
                  <textarea
                    rows={5}
                    maxLength={600}
                    value={site.about}
                    placeholder={starter.bio}
                    onChange={(e) => patch({ about: e.target.value })}
                  />,
                )}
                {field(
                  "Topics",
                  <input
                    maxLength={150}
                    value={site.topics}
                    placeholder={starter.topics}
                    onChange={(e) => patch({ topics: e.target.value })}
                  />,
                )}
                <small>Separate topics with commas.</small>
                {toggle("Show highlights", "showTopics")}
                <label className="flex gap-2 items-center">
                  <input
                    type="checkbox"
                    checked={site.showCalls}
                    onChange={(e) => patch({ showCalls: e.target.checked })}
                  />
                  Show booking options
                </label>
                {site.showCalls && (
                  <>
                    {field(
                      "Booking button",
                      <input
                        maxLength={40}
                        value={site.button}
                        onChange={(e) => patch({ button: e.target.value })}
                      />,
                    )}
                    {w.ready ? (
                      <a
                        href={bookingFor(p.username)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs underline"
                      >
                        View booking page ↗
                      </a>
                    ) : (
                      <small>
                        Call options appear after you finish booking setup.
                      </small>
                    )}
                  </>
                )}
              </>
            ) : tab === "Inbox" ? (
              <>
                <h3>Website enquiries</h3>
                <small>
                  Visitors supply their own email addresses. Reply using your
                  email app.
                </small>
                {!w.enquiries?.length && <p>No enquiries yet.</p>}
                {w.enquiries?.map((item) => (
                  <div className="site-link-edit" key={item.id}>
                    <strong>{item.email}</strong>
                    <small>{new Date(item.created).toLocaleString()}</small>
                    <p className="whitespace-pre-wrap">{item.message}</p>
                    <div className="flex justify-between">
                      <Button variant="outline" asChild>
                        <a href={"mailto:" + item.email}>Reply</a>
                      </Button>
                      <Button
                        variant="icon"
                        aria-label="Delete enquiry"
                        onClick={() => {
                          if (
                            window.confirm("Permanently delete this enquiry?")
                          )
                            void mutate("removeEnquiry", { id: item.id }).catch(
                              report,
                            );
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                ))}
              </>
            ) : tab === "Feed" ? (
              <>
                <h3>Photo gallery</h3>
                {toggle("Show gallery on first post", "showGallery")}
                {site.showGallery && (
                  <>
                    <small>
                      Add up to seven photos. Removing all photos restores the
                      starter gallery.
                    </small>
                    <div className="site-thumbs">
                      {site.gallery.map((src, i) => (
                        <div key={i}>
                          <img src={src} alt={"Image " + (i + 1)} />
                          <div className="flex">
                            <Button
                              variant="icon"
                              disabled={!i || uploading}
                              aria-label={"Move image " + (i + 1) + " earlier"}
                              onClick={() => {
                                const gallery = site.gallery.slice();
                                gallery.splice(
                                  i - 1,
                                  0,
                                  ...gallery.splice(i, 1),
                                );
                                patch({ gallery });
                              }}
                            >
                              <ArrowUp />
                            </Button>
                            <Button
                              variant="icon"
                              disabled={uploading}
                              aria-label={"Remove image " + (i + 1)}
                              onClick={() =>
                                patch({
                                  gallery: site.gallery.filter(
                                    (_, n) => n !== i,
                                  ),
                                })
                              }
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <input
                      type="file"
                      ref={galleryInput}
                      hidden
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      aria-label="Gallery files"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files ?? []);
                        e.target.value = "";
                        if (files.length + site.gallery.length > 7)
                          return toast.error(
                            "Choose up to seven photos in total.",
                          );
                        setUploading(true);
                        try {
                          const gallery = site.gallery.slice();
                          for (const file of files)
                            gallery.push(await resize(file, true));
                          patch({ gallery });
                        } catch {
                          toast.error(
                            "Choose smaller JPG, PNG or WebP photos under 8 MB each.",
                          );
                        } finally {
                          setUploading(false);
                        }
                      }}
                    />
                    <Button
                      variant="outline"
                      busy={uploading}
                      disabled={site.gallery.length >= 7}
                      onClick={() => galleryInput.current?.click()}
                    >
                      <ImagePlus />
                      Upload photos
                    </Button>
                  </>
                )}
                <h3>Feed posts</h3>
                <small>
                  Posts appear in this order. Members only shows a public teaser
                  with an access enquiry. Keep private content out of the
                  teaser. Removing all posts restores the starter feed.
                </small>
                {site.posts.map((post, i) => (
                  <div className="site-link-edit" key={i}>
                    {field(
                      "Post " + (i + 1),
                      <textarea
                        rows={3}
                        value={post.text}
                        maxLength={700}
                        placeholder={starter.posts[i]?.text || "New update"}
                        onChange={(e) =>
                          updatePost(i, {
                            text: e.target.value,
                            updated: Date.now(),
                          })
                        }
                      />,
                    )}
                    <label className="flex gap-2 items-center">
                      <input
                        type="checkbox"
                        checked={post.members}
                        onChange={(e) =>
                          updatePost(i, { members: e.target.checked })
                        }
                      />
                      Members only teaser
                    </label>
                    <div className="flex items-center">
                      <label className="flex items-center grow gap-2">
                        <input
                          type="checkbox"
                          checked={post.pinned}
                          onChange={(e) =>
                            updatePost(i, { pinned: e.target.checked })
                          }
                        />
                        Pinned
                      </label>
                      <Button
                        variant="icon"
                        aria-label={"Move post " + (i + 1) + " up"}
                        disabled={!i}
                        onClick={() => {
                          const posts = site.posts.slice();
                          posts.splice(i - 1, 0, ...posts.splice(i, 1));
                          patch({ posts });
                        }}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        variant="icon"
                        aria-label={"Remove post " + (i + 1)}
                        onClick={() =>
                          patch({ posts: site.posts.filter((_, n) => i !== n) })
                        }
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                ))}
                <Button
                  variant="outline"
                  disabled={site.posts.length >= 10}
                  onClick={() =>
                    patch({
                      posts: [
                        ...site.posts,
                        {
                          text: "",
                          members: false,
                          pinned: false,
                          updated: Date.now(),
                        },
                      ],
                    })
                  }
                >
                  <Plus />
                  Add post
                </Button>
              </>
            ) : tab === "Offers" ? (
              <>
                <h3>Contact & live events</h3>
                <small>
                  Leave links blank to receive enquiries in your Inbox. Add
                  HTTPS links for social profiles, event registration or
                  external checkout.
                </small>
                {field(
                  "Connect URL",
                  <input
                    type="url"
                    placeholder="https://"
                    maxLength={500}
                    value={site.connect}
                    onChange={(e) => patch({ connect: e.target.value })}
                  />,
                )}
                {toggle("Show live event", "showLive")}
                {site.showLive && (
                  <>
                    {field(
                      "Event title",
                      <input
                        value={site.live}
                        maxLength={100}
                        placeholder={starter.live}
                        onChange={(e) => patch({ live: e.target.value })}
                      />,
                    )}
                    {field(
                      "Event URL",
                      <input
                        type="url"
                        placeholder="https://"
                        maxLength={500}
                        value={site.liveUrl}
                        onChange={(e) => patch({ liveUrl: e.target.value })}
                      />,
                    )}
                  </>
                )}
                <h3>Subscriptions</h3>
                {toggle("Show subscriptions", "showPlans")}
                {site.showPlans && (
                  <>
                    <small>
                      Remove all plans to restore the two starter plans.
                    </small>
                    {site.plans.map((plan, i) => (
                      <div className="site-link-edit" key={i}>
                        {field(
                          "Plan name " + (i + 1),
                          <input
                            value={plan.name}
                            maxLength={40}
                            placeholder={
                              starter.plans[i]?.name || "Plan " + (i + 1)
                            }
                            onChange={(e) =>
                              updatePlan(i, { name: e.target.value })
                            }
                          />,
                        )}
                        {field(
                          "Monthly price ₹ " + (i + 1),
                          <input
                            type="number"
                            min={0}
                            max={999999}
                            value={plan.price}
                            onChange={(e) =>
                              updatePlan(i, { price: Number(e.target.value) })
                            }
                          />,
                        )}
                        {field(
                          "Checkout URL " + (i + 1),
                          <input
                            type="url"
                            maxLength={500}
                            placeholder="https://"
                            value={plan.url}
                            onChange={(e) =>
                              updatePlan(i, { url: e.target.value })
                            }
                          />,
                        )}
                        <Button
                          variant="ghost"
                          onClick={() =>
                            patch({
                              plans: site.plans.filter((_, n) => i !== n),
                            })
                          }
                        >
                          <Trash2 />
                          Remove plan
                        </Button>
                      </div>
                    ))}
                    <Button
                      variant="outline"
                      disabled={site.plans.length >= 5}
                      onClick={() =>
                        patch({
                          plans: [
                            ...site.plans,
                            { name: "", price: 199, url: "" },
                          ],
                        })
                      }
                    >
                      <Plus />
                      Add plan
                    </Button>
                  </>
                )}
              </>
            ) : (
              <>
                <h3>Featured links</h3>
                <small>
                  Add up to eight links to your social profiles, work or
                  resources.
                </small>
                {site.links.map((l, i) => (
                  <div key={i} className="site-link-edit">
                    <div className="flex items-center">
                      <strong className="grow">Link {i + 1}</strong>
                      <Button
                        variant="icon"
                        aria-label={"Move link " + (i + 1) + " up"}
                        disabled={!i}
                        onClick={() => move(i, -1)}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        variant="icon"
                        aria-label={"Move link " + (i + 1) + " down"}
                        disabled={i === site.links.length - 1}
                        onClick={() => move(i, 1)}
                      >
                        <ArrowDown />
                      </Button>
                      <Button
                        variant="icon"
                        aria-label={"Remove link " + (i + 1)}
                        onClick={() =>
                          patch({ links: site.links.filter((_, n) => n !== i) })
                        }
                      >
                        <Trash2 />
                      </Button>
                    </div>
                    {(["label", "url"] as const).map((k) => (
                      <input
                        key={k}
                        aria-label={
                          (k === "label" ? "Link title " : "Link URL ") +
                          (i + 1)
                        }
                        placeholder={k === "label" ? "Link title" : "https://"}
                        maxLength={k === "label" ? 48 : 500}
                        value={l[k]}
                        onChange={(e) =>
                          patch({
                            links: site.links.map((item, n) =>
                              n === i ? { ...item, [k]: e.target.value } : item,
                            ),
                          })
                        }
                      />
                    ))}
                  </div>
                ))}
                <Button
                  disabled={site.links.length >= 8}
                  variant="outline"
                  onClick={() =>
                    patch({ links: [...site.links, { label: "", url: "" }] })
                  }
                >
                  <Plus />
                  Add link
                </Button>
              </>
            )}
          </fieldset>
        </aside>
        <div className="studio-stage">
          <div className="stage-tools">
            <strong>Live preview</strong>
            <div>
              <button
                aria-label="Desktop preview"
                aria-pressed={!phone}
                onClick={() => setPhone(false)}
              >
                <Monitor size={17} />
              </button>
              <button
                aria-label="Mobile preview"
                aria-pressed={phone}
                onClick={() => setPhone(true)}
              >
                <Smartphone size={17} />
              </button>
            </div>
          </div>
          <div className="studio-frame" data-phone={phone}>
            <CreatorPage data={draft} mode="inline" />
          </div>
        </div>
      </div>
      {discard && (
        <Modal title="Discard website changes?" close={() => setDiscard(false)}>
          <p>Your saved website will stay the same.</p>
          <div className="actions">
            <Button variant="outline" onClick={() => setDiscard(false)}>
              Keep editing
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                forget();
                go("bookings");
              }}
            >
              Discard changes
            </Button>
          </div>
        </Modal>
      )}
    </main>
  );
}
