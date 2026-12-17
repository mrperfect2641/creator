import { useEffect, useState, useRef, type FormEvent } from "react";
import { motion, AnimatePresence } from "motion/react";
import Cropper, { type Area } from "react-easy-crop";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Smartphone,
  Mail,
  UserRound,
  Plus,
  Image as ImageIcon,
  Check,
  Video,
  CalendarDays,
  Wallet,
} from "lucide-react";
import { Brand, Modal, Button, FieldError, Avatar } from "./ui";
import {
  useApp,
  useWorkspace,
  api,
  report,
  openGoogle,
  googleErrors,
} from "@/lib/client";
import {
  emptyProfile,
  websiteFonts,
  fontFamily,
  emailIssue,
  type Profile as Creator,
  type Workspace,
} from "@/lib/model";
const rules = "Use 8+ characters with a mix of letters, numbers and symbols.";
const steps = [
  [
    "Set your hours",
    "Choose when you’re free and how much each call costs.",
    CalendarDays,
  ],
  [
    "Share your link",
    "Let your audience request a video or voice call.",
    Video,
  ],
  [
    "Get paid",
    "Approve the requests that work for you and track earnings.",
    Wallet,
  ],
] as const;
const testMode = process.env.NEXT_PUBLIC_TEST_MODE === "yes";
function Landing({ open, signIn }: { open: () => void; signIn: () => void }) {
  const { w, nav, mutate } = useApp();
  const demo = () =>
    mutate("demo")
      .then(() => nav("bookings"))
      .catch(report);
  return (
    <div className="landing">
      <header>
        <Brand />
        <nav>
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <button onClick={() => (w ? nav("bookings") : signIn())}>
            Dashboard
          </button>
          {testMode && <button onClick={demo}>View demo</button>}
        </nav>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={signIn}>
            Sign in
          </Button>
          <Button onClick={open}>Join as a Creator</Button>
        </div>
      </header>
      <main>
        <h4>Creators.app · 1:1 bookings</h4>
        <h1>
          Turn your time into
          <br />
          your business.
        </h1>
        <p>
          Build your creator website, offer paid calls, and manage brand
          opportunities from one place.
        </p>
        <div className="flex gap-3 justify-center">
          <Button size="lg" onClick={open}>
            Get started
            <ArrowRight />
          </Button>
          <Button
            variant="outline"
            size="lg"
            onClick={() => document.getElementById("how")?.scrollIntoView()}
          >
            Learn more
          </Button>
        </div>
        <div id="features" className="landing-preview">
          <div className="browser-bar">
            <i />
            <i />
            <i /> creators.app/aanya
          </div>
          <Website
            p={{
              ...emptyProfile,
              first: "Aanya",
              last: "Kapoor",
              username: "aanya",
              photo: "/person1.jpg",
            }}
          />
        </div>
        <div id="how">
          {steps.map(([t, d, I]) => (
            <article key={t}>
              <I />
              <h2>{t}</h2>
              <p>{d}</p>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
type Step =
  "email" | "mobile" | "otp" | "create" | "login" | "forgot" | "sent" | "reset";
export function Welcome() {
  const [token, setToken] = useState(() =>
    new URLSearchParams(location.hash.slice(1)).get("reset"),
  );
  const [authError, setAuthError] = useState(() => {
    const reason = new URLSearchParams(location.search).get("google");
    return reason && Object.hasOwn(googleErrors, reason)
      ? googleErrors[reason]
      : "";
  });
  const [login, setLogin] = useState(
    () => !new URLSearchParams(location.search).has("signup"),
  );
  useEffect(() => {
    if (token || authError) history.replaceState({}, "", "/?view=welcome");
  }, [token, authError]);
  const [show, setShow] = useState(!!token || !!authError);
  useEffect(() => {
    function onHashChange() {
      const reset = new URLSearchParams(location.hash.slice(1)).get("reset");
      if (reset) {
        setToken(reset);
        setShow(true);
      }
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  return (
    <>
      <Landing
        open={() => {
          setLogin(false);
          setShow(true);
        }}
        signIn={() => {
          setLogin(true);
          setShow(true);
        }}
      />
      {show && (
        <Auth
          key={token ?? "auth"}
          token={token}
          initialError={authError}
          login={login}
          close={() => {
            setShow(false);
            setToken(null);
            setAuthError("");
          }}
        />
      )}
    </>
  );
}
function Auth({
  initialError,
  close,
  token,
  login,
}: {
  initialError: string;
  login: boolean;
  close: () => void;
  token: string | null;
}) {
  const [step, setStep] = useState<Step>(token ? "reset" : "email"),
    [email, setEmail] = useState(""),
    [mobile, setMobile] = useState(""),
    [password, setPassword] = useState(""),
    [visible, setVisible] = useState(false),
    [error, setError] = useState(initialError),
    [code, setCode] = useState(""),
    [resend, setResend] = useState(0),
    [busy, setBusy] = useState(false);
  const { mutate, go, now } = useApp();
  const wait = Math.max(0, Math.ceil((resend - now) / 1000));
  function next(s: Step) {
    setStep(s);
    setError("");
    setPassword("");
    setCode("");
    setVisible(false);
  }
  function enter(w: Workspace) {
    go(w.profile ? "bookings" : "profile");
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (step === "email") {
        const issue = emailIssue(email);
        if (issue) throw Error(issue);
        setEmail(email.trim());
        next(login ? "login" : "create");
      } else if (step === "mobile") {
        if (mobile.length !== 10)
          throw Error("Enter a 10-digit mobile number.");
        setResend(Date.now() + 30000);
        next("otp");
      } else if (step === "otp") enter(await mutate("phone", { mobile, code }));
      else if (step === "forgot" || step === "sent") {
        await api("forgot", { email });
        next("sent");
        setResend(Date.now() + 30000);
      } else {
        if (
          step !== "login" &&
          (password.length < 8 ||
            !/[a-z]/i.test(password) ||
            !/[0-9]/.test(password) ||
            !/[\W_]/.test(password))
        )
          throw Error(rules);
        if (step === "reset") {
          await api("reset", { token, password });
          useApp.setState({ w: null });
          toast.success("Password updated. Sign in with your new password.");
          close();
          return;
        }
        enter(
          await mutate(step === "create" ? "register" : step, {
            email,
            password,
            token,
          }),
        );
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const pass = ["create", "login", "reset"].includes(step);
  return (
    <Modal
      hide
      title="Sign in or create an account"
      close={close}
      className="auth"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.form
          noValidate
          key={step}
          onSubmit={submit}
          className="stack"
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -8 }}
          transition={{ duration: 0.16 }}
        >
          {["email", "mobile"].includes(step) ? (
            <>
              <div className="auth-intro">
                <img src="/icon.svg" width={46} alt="" />
                <h2>Welcome to Creators.app</h2>
                <p>
                  {login
                    ? "Sign in to your creator account."
                    : "Create your account."}
                </p>
              </div>
              <div className="flex justify-between items-center">
                <label htmlFor="identity">
                  {step === "email" ? "Email" : "Mobile number"}
                </label>
                {testMode && (
                  <Button
                    variant="text"
                    onClick={() => next(step === "email" ? "mobile" : "email")}
                  >
                    {step === "email" ? (
                      <>
                        <Smartphone />
                        Use mobile number
                      </>
                    ) : (
                      <>
                        <Mail />
                        Use email
                      </>
                    )}
                  </Button>
                )}
              </div>
              {step === "email" ? (
                <input
                  autoFocus
                  id="identity"
                  type="email"
                  autoComplete="email"
                  placeholder="you@email.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value.trim());
                    setError("");
                  }}
                />
              ) : (
                <div className="phone-input">
                  <span>+91</span>
                  <input
                    autoFocus
                    id="identity"
                    type="tel"
                    placeholder="00000 00000"
                    value={mobile}
                    onChange={(e) => {
                      setMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                      setError("");
                    }}
                  />
                </div>
              )}
              <FieldError>{error}</FieldError>
              <Button
                type="submit"
                disabled={step === "email" ? !email : !mobile}
                busy={busy}
              >
                {step === "email" ? "Continue with Email" : "Send code"}
              </Button>
              {step === "email" && (
                <div className="stack social">
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setError("");
                      try {
                        await openGoogle(login ? "signin" : "signup");
                      } catch (err) {
                        setError((err as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      width="18"
                      height="18"
                      stroke="none"
                    >
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.09-1.93 3.28-4.77 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.1a6.58 6.58 0 010-4.2V7.06H2.18a11 11 0 000 9.88z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.2 1.64l3.15-3.15C17.45 2.1 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06L5.84 9.9C6.71 7.3 9.14 5.38 12 5.38z"
                      />
                    </svg>
                    {login ? "Sign in with Google" : "Sign up with Google"}
                  </Button>
                </div>
              )}
            </>
          ) : (
            <>
              <Button
                className="self-start"
                variant="icon"
                aria-label="Back"
                onClick={() =>
                  next(
                    step === "otp"
                      ? "mobile"
                      : step === "forgot" || step === "sent"
                        ? "login"
                        : "email",
                  )
                }
              >
                <ArrowLeft />
              </Button>
              {email && step !== "otp" && (
                <div className="identity">
                  {email}
                  <Button variant="text" onClick={() => next("email")}>
                    Edit
                  </Button>
                </div>
              )}
              {pass && (
                <>
                  <div>
                    <h2>
                      {step === "login"
                        ? "Enter your password"
                        : step === "reset"
                          ? "Choose a new password"
                          : "Create a password"}
                    </h2>
                    <p className="muted">
                      {step === "login"
                        ? "Welcome back! Enter your password to continue."
                        : step === "create"
                          ? "You’re creating a new Creators.app account."
                          : rules}
                    </p>
                  </div>
                  <div className="password">
                    <input
                      aria-label="Password"
                      autoComplete={
                        step === "login" ? "current-password" : "new-password"
                      }
                      autoFocus
                      type={visible ? "text" : "password"}
                      maxLength={128}
                      placeholder={
                        step === "login"
                          ? "Enter your password"
                          : "Create a password"
                      }
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setError("");
                      }}
                    />
                    <Button
                      variant="icon"
                      aria-label={visible ? "Hide password" : "Show password"}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? <EyeOff /> : <Eye />}
                    </Button>
                  </div>
                  {step === "login" ? (
                    <Button
                      variant="text"
                      className="self-end"
                      onClick={() => next("forgot")}
                    >
                      Forgot password?
                    </Button>
                  ) : (
                    <small>{rules}</small>
                  )}
                  <FieldError>{error}</FieldError>
                  <Button type="submit" disabled={!password} busy={busy}>
                    {step === "login"
                      ? "Log in"
                      : step === "create"
                        ? "Create account"
                        : "Save password"}
                  </Button>
                </>
              )}
              {step === "otp" && (
                <>
                  <h2>Enter verification code</h2>
                  <p>Enter the 6-digit code for +91 {mobile}.</p>
                  <small>Local demo · Use 482916. No SMS is sent.</small>
                  <div className="otp">
                    {Array.from({ length: 6 }, (_, i) => (
                      <input
                        key={i}
                        aria-label={"Digit " + (i + 1)}
                        autoFocus={!i}
                        value={code[i] || ""}
                        inputMode="numeric"
                        autoComplete={i === 0 ? "one-time-code" : "off"}
                        onFocus={(e) => e.currentTarget.select()}
                        onPaste={(e) => {
                          e.preventDefault();
                          setCode(
                            e.clipboardData
                              .getData("text")
                              .replace(/\D/g, "")
                              .slice(0, 6),
                          );
                          setError("");
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Backspace" && !code[i]) {
                            setCode(code.slice(0, -1));
                            (
                              e.currentTarget
                                .previousElementSibling as HTMLInputElement
                            )?.focus();
                          }
                        }}
                        onChange={(e) => {
                          const s = e.target.value.replace(/\D/g, "");
                          setError("");
                          setCode(
                            s.length >= 6
                              ? s.slice(0, 6)
                              : code.slice(0, i) +
                                  s.slice(-1) +
                                  code.slice(i + 1),
                          );
                          if (s)
                            (
                              e.currentTarget
                                .nextElementSibling as HTMLInputElement
                            )?.focus();
                        }}
                      />
                    ))}
                  </div>
                  <FieldError>{error}</FieldError>
                  <Button
                    variant="text"
                    disabled={!!wait}
                    onClick={() => {
                      setResend(Date.now() + 30000);
                      setCode("");
                      toast.success("Demo code renewed");
                    }}
                  >
                    {wait
                      ? "Resend in 00:" + String(wait).padStart(2, "0")
                      : "Resend code"}
                  </Button>
                  <Button
                    type="submit"
                    busy={busy}
                    disabled={code.length !== 6}
                  >
                    Verify
                  </Button>
                </>
              )}

              {step === "forgot" && (
                <>
                  <h2>Reset your password</h2>
                  <p>Generate a reset link for the email above.</p>
                  <Button type="submit" busy={busy}>
                    Send reset link
                  </Button>
                </>
              )}
              {step === "sent" && (
                <>
                  <h2>Check your inbox</h2>
                  <p>
                    If this email is registered, you’ll receive a password reset
                    link. Use the latest link within 15 minutes.
                  </p>
                  <Button onClick={() => next("login")}>Back to log in</Button>
                  <Button
                    variant="text"
                    type="submit"
                    disabled={wait > 0 || busy}
                  >
                    {wait ? "Resend in " + wait + "s" : "Resend link"}
                  </Button>
                </>
              )}

              {!pass && step !== "otp" && <FieldError>{error}</FieldError>}
            </>
          )}
        </motion.form>
      </AnimatePresence>
    </Modal>
  );
}
function PhotoEditor({
  src,
  save,
  cancel,
  retry,
}: {
  src: string;
  save: (s: string) => void;
  cancel: () => void;
  retry: () => void;
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 }),
    [zoom, setZoom] = useState(1),
    [area, setArea] = useState<Area>(),
    [failed, setFailed] = useState(false);
  async function finish() {
    if (!area) return;
    try {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 480;
      canvas
        .getContext("2d")!
        .drawImage(
          image,
          area.x,
          area.y,
          area.width,
          area.height,
          0,
          0,
          480,
          480,
        );
      save(canvas.toDataURL("image/jpeg", 0.86));
    } catch {
      setFailed(true);
    }
  }
  return (
    <Modal
      title={failed ? "Upload failed" : "Crop your photo"}
      close={cancel}
      className="auth"
    >
      {failed ? (
        <>
          <p>Check the image and try again.</p>
          <div className="empty mt-4">
            <ImageIcon />
            Upload failed
          </div>
        </>
      ) : (
        <>
          <p className="muted">
            Use a PNG or JPG at least 300 × 300 px for best results.
          </p>
          <div className="crop">
            <Cropper
              image={src}
              aspect={1}
              cropShape="round"
              crop={crop}
              zoom={zoom}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={(_, a) => setArea(a)}
              mediaProps={{ onError: () => setFailed(true) }}
            />
          </div>
          <div className="flex items-center gap-3">
            <ImageIcon size={14} />
            <input
              type="range"
              aria-label="Photo zoom"
              min="1"
              max="3"
              step=".01"
              value={zoom}
              onChange={(e) => setZoom(+e.target.value)}
            />
            <ImageIcon size={20} />
          </div>
        </>
      )}
      <div className="actions">
        <Button variant="ghost" onClick={cancel}>
          Cancel
        </Button>
        <Button
          className="grow"
          disabled={!failed && !area}
          onClick={failed ? retry : finish}
        >
          {failed ? "Try again" : "Save photo"}
        </Button>
      </div>
    </Modal>
  );
}
export function Profile() {
  const w = useWorkspace(),
    { go, mutate, busy } = useApp();
  const [p, setP] = useState<Creator>(w.profile || emptyProfile),
    [crop, setCrop] = useState(""),
    [error, setError] = useState(""),
    [photoError, setPhotoError] = useState(""),
    [taken, setTaken] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const edit = (patch: Partial<Creator>) => {
    setP({ ...p, ...patch });
    setError("");
  };
  useEffect(() => {
    setTaken(false);
    if (p.username.length < 3 || p.username === w.profile?.username) return;
    let active = true;
    const t = setTimeout(
      () =>
        api<{ taken: boolean }>("username", { username: p.username })
          .then((r) => {
            if (active) setTaken(r.taken);
          })
          .catch(report),
      300,
    );
    return () => {
      clearTimeout(t);
      active = false;
    };
  }, [p.username, w.profile?.username]);
  function photo(f?: File) {
    if (!f) return;
    if (
      !["image/png", "image/jpeg"].includes(f.type) ||
      f.size >= 5 * 1024 * 1024
    ) {
      setPhotoError("Use a PNG or JPG under 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setCrop(String(reader.result));
    reader.onerror = () => setPhotoError("Upload failed. Try again.");
    reader.readAsDataURL(f);
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!p.photo) return setPhotoError("A profile photo is required.");
    if (!/^[a-z0-9_][a-z0-9_.]{2,29}$/.test(p.username))
      return setError(
        "Use 3–30 letters, numbers, dots or underscores. Start with a letter, number or underscore.",
      );
    try {
      await mutate("profile", { profile: p });
      go(w.profile ? "bookings" : "customize");
    } catch (err) {
      setError((err as Error).message);
    }
  }
  const card = (
    <>
      <form
        className={(w.profile ? "profile-box " : "") + "stack"}
        onSubmit={submit}
      >
        <div className="text-center">
          <h1>{w.profile ? "Edit profile" : "Complete your profile"}</h1>
          <p className="muted mt-2">This is how fans will see you.</p>
        </div>
        <button
          type="button"
          className="upload"
          aria-invalid={!!photoError}
          onClick={() => file.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            photo(e.dataTransfer.files[0]);
          }}
        >
          {p.photo ? (
            <>
              <Avatar src={p.photo} name={p.first} size={86} />
              Replace photo
            </>
          ) : (
            <>
              <div>
                <UserRound size={37} />
                <Plus size={22} />
              </div>
              Add photo
            </>
          )}
        </button>
        <input
          hidden
          ref={file}
          type="file"
          accept="image/png,image/jpeg"
          onChange={(e) => {
            photo(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <FieldError>{photoError}</FieldError>
        <div className="flex gap-3">
          {(["first", "last"] as const).map((k) => (
            <label className="field min-w-0" key={k}>
              {k === "first" ? "First" : "Last"} name
              <input
                required
                maxLength={40}
                value={p[k]}
                onChange={(e) => edit({ [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <label className="field">
          Username
          <input
            required
            placeholder="Choose a username"
            value={p.username}
            onChange={(e) =>
              edit({ username: e.target.value.toLowerCase().trim() })
            }
          />
        </label>
        {taken && (
          <>
            <FieldError>This username is already taken.</FieldError>
            <div className="flex gap-2 flex-wrap">
              {[
                p.username +
                  "." +
                  (p.last.toLowerCase().replace(/[^a-z]/g, "") || "me"),
                "its" + p.username,
                p.username + "_1",
              ].map((name) => (
                <button
                  type="button"
                  className="chip"
                  onClick={() => edit({ username: name })}
                  key={name}
                >
                  {name}
                </button>
              ))}
            </div>
          </>
        )}
        <small className="text-center break-all">
          creators.app/{p.username || "username"}
        </small>
        <FieldError>{error}</FieldError>
        <Button
          type="submit"
          busy={busy}
          disabled={taken || !p.first.trim() || !p.last.trim() || !p.username}
        >
          {w.profile ? "Save profile" : "Continue"}
        </Button>
        <Button
          variant="text"
          onClick={() =>
            w.profile
              ? go("bookings")
              : mutate("logout")
                  .then(() => go("welcome"))
                  .catch(report)
          }
        >
          {w.profile ? "Cancel" : "Sign out"}
        </Button>
      </form>
      {crop && (
        <PhotoEditor
          src={crop}
          save={(photo) => {
            edit({ photo });
            setCrop("");
            setPhotoError("");
          }}
          cancel={() => setCrop("")}
          retry={() => {
            setCrop("");
            file.current?.click();
          }}
        />
      )}
    </>
  );
  if (!w.profile)
    return (
      <Modal
        locked
        hide
        title="Complete your profile"
        close={() => {}}
        className="profile-box"
      >
        {card}
      </Modal>
    );
  return (
    <div className="onboard">
      <Brand />
      {card}
    </div>
  );
}
function Website({ p }: { p: Creator }) {
  const style = { background: p.color };
  return (
    <div
      className="web-preview"
      style={{
        fontFamily: fontFamily(p.font),
      }}
    >
      <div>
        <div
          className="cover"
          style={{
            backgroundColor: p.color,
            backgroundImage: "url(/wellness.jpg)",
          }}
        />
        <Avatar name={p.first} src={p.photo} size={64} />
        <h2>
          {p.first} {p.last}
        </h2>
        <p>@{p.username}</p>
        <p>Wellness coach · Mindful movement and simple everyday routines.</p>
        <div className="flex gap-2 items-center justify-center">
          <span style={style}>Send enquiry</span>Connect
        </div>
        <strong>Highlights</strong>
        <p>Yoga · Recipes · Q&A · Travel</p>
      </div>
      <div className="feed">
        <div className="feed-tags">
          <b>All</b> Members only　Public
        </div>
        <small>Recent · Pinned</small>
        <div className="preview-gallery">
          <img src={p.photo} alt="Creator preview" />
          <ImageIcon />
          <ImageIcon />
          <ImageIcon />
          <b>+3</b>
        </div>
        <h3>Sunday market haul + what’s in my studio bag this week</h3>
        <small>2h ago</small>
        <p>
          Three things I wish someone told me before my first year of teaching
          yoga. Your body will not look like your students’ bodies. That’s a
          practice too.
        </p>
        <small>5h ago</small>
        <strong>My weekly wellness routine</strong>
      </div>
      <div className="preview-rail">
        <div style={style}>
          <Video />
          Live Q&A · Building a slow morning routine
        </div>
        <strong>Subscriptions</strong>
        <p>Community · ₹199 / month</p>
        <span style={style}>Subscribe</span>
        <p>Inner Circle · ₹599 / month</p>
        <span style={style}>Subscribe</span>
      </div>
    </div>
  );
}
export function Customize() {
  const { profile } = useWorkspace(),
    { go, mutate, busy } = useApp(),
    [p, setP] = useState({
      ...profile!,
      font: websiteFonts.find((f) => f === profile!.font) ?? websiteFonts[0],
    });
  return (
    <main className="customize">
      <h1>Here’s your website</h1>
      <p className="muted">
        Preview and customize the look — you can always change this later.
      </p>
      <div className="custom-grid">
        <div className="preview">
          <div className="browser-bar">
            <i />
            <i />
            <i />
            creators.app/{p.username}
          </div>
          <Website p={p} />
        </div>
        <div className="rail">
          <div className="panel">
            <h2>Make it yours</h2>
            <p>Pick a look for your site.</p>
            <h3>Color</h3>
            <div className="flex gap-3 my-4">
              {["#6337e8", "#1c1b21", "#c54713", "#cf2233"].map((color, i) => (
                <button
                  key={color}
                  className="swatch"
                  style={{ background: color }}
                  aria-label={["Purple", "Charcoal", "Orange", "Red"][i]}
                  aria-pressed={p.color === color}
                  onClick={() => setP({ ...p, color })}
                >
                  {color === p.color && <Check />}
                  <small aria-hidden>
                    {["Purple", "Charcoal", "Orange", "Red"][i]}
                  </small>
                </button>
              ))}
            </div>
            <h3>Font</h3>
            {websiteFonts.map((font) => (
              <button
                key={font}
                className="font-option"
                style={{
                  fontFamily: fontFamily(font),
                }}
                aria-pressed={font === p.font}
                onClick={() => setP({ ...p, font })}
              >
                Aa　{font}
              </button>
            ))}
          </div>
          <div className="panel website-features">
            <span>
              <ImageIcon />
              Post exclusive content for your subscribers
            </span>
            <span>
              <Wallet />
              Sell memberships and one-off unlocks
            </span>
            <span>
              <ArrowRight />
              Replace every other bio link with this one
            </span>
          </div>
        </div>
      </div>
      <div className="flex gap-3 mt-6 flex-wrap">
        <Button
          busy={busy}
          style={{ background: p.color }}
          onClick={() =>
            mutate("profile", { profile: p })
              .then(() => {
                toast.success("Website saved");
                go("bookings");
              })
              .catch(report)
          }
        >
          Complete building the website
        </Button>
        <Button variant="outline" onClick={() => go("bookings")}>
          Skip to dashboard
        </Button>
      </div>
    </main>
  );
}
