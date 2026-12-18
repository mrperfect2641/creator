import * as Dialog from "@radix-ui/react-dialog";
import * as Popover from "@radix-ui/react-popover";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { twMerge } from "tailwind-merge";
import { clsx } from "clsx";
import { Check, ChevronDown, X, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type ComponentProps } from "react";
const buttonVariants = cva("btn", {
  variants: {
    variant: {
      default: "primary",
      outline: "outline-btn",
      ghost: "ghost",
      danger: "danger",
      light: "light",
      text: "text-btn",
      icon: "icon-btn",
    },
    size: { sm: "small", lg: "large", md: "medium" },
  },
  defaultVariants: { variant: "default", size: "md" },
});
export function Select<T extends string | number>({
  value,
  onChange,
  options,
  label,
  className,
  align = "start",
  icon,
  disabled,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  label: string;
  className?: string;
  align?: "start" | "center" | "end";
  icon?: ReactNode;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const current = options.find((option) => option.value === value);
  function reveal() {
    const node = list.current?.querySelector<HTMLElement>("[data-selected]");
    if (!node || !list.current) return;
    list.current.scrollTop =
      node.offsetTop - list.current.clientHeight / 2 + node.clientHeight / 2;
    node.focus({ preventScroll: true });
  }
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        className={clsx("pick-trigger", className)}
        aria-label={label}
        disabled={disabled}
      >
        {icon}
        <span>{current?.label ?? "Select"}</span>
        <ChevronDown size={14} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="pick-menu"
          align={align}
          sideOffset={6}
          collisionPadding={12}
          role="listbox"
          aria-label={label}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            requestAnimationFrame(reveal);
          }}
        >
          <div className="pick-options" ref={list}>
            {options.map((option) => {
              const selected = option.value === value;
              return (
                <button
                  key={String(option.value)}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  data-selected={selected || undefined}
                  className={selected ? "is-selected" : ""}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                >
                  <span>{option.label}</span>
                  {selected && <Check size={16} />}
                </button>
              );
            })}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
export function Button({
  variant,
  size,
  className,
  asChild,
  busy,
  children,
  ...props
}: ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean; busy?: boolean }) {
  const Tag = asChild ? Slot : "button";
  return (
    <Tag
      type="button"
      {...props}
      disabled={busy || props.disabled}
      className={twMerge(buttonVariants({ variant, size }), className)}
    >
      {busy ? (
        <>
          <LoaderCircle className="animate-spin" />
          Working…
        </>
      ) : (
        children
      )}
    </Tag>
  );
}
export function Modal({
  title,
  children,
  close,
  drawer = false,
  hide = false,
  className = "",
  locked = false,
  scrollHint = false,
  quiet = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  drawer?: boolean;
  hide?: boolean;
  className?: string;
  locked?: boolean;
  scrollHint?: boolean;
  quiet?: boolean;
}) {
  useEffect(() => {
    if (!scrollHint || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    let cancel = false;
    let frame = 0;
    let el: HTMLElement | null = null;
    const timers = new Set<number>();
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const id = window.setTimeout(() => {
          timers.delete(id);
          resolve();
        }, ms);
        timers.add(id);
      });
    const glide = (to: number, ms: number) =>
      new Promise<void>((resolve) => {
        const node = el;
        if (!node) return resolve();
        const from = node.scrollTop;
        const start = performance.now();
        const tick = (now: number) => {
          if (cancel) return resolve();
          const t = Math.min(1, (now - start) / ms);
          const eased = 1 - (1 - t) ** 3;
          node.scrollTop = from + (to - from) * eased;
          if (t < 1) frame = requestAnimationFrame(tick);
          else resolve();
        };
        frame = requestAnimationFrame(tick);
      });
    const halt = () => {
      cancel = true;
    };
    const run = async () => {
      for (let i = 0; i < 20 && !el && !cancel; i++) {
        el = document.querySelector<HTMLElement>(".calendar-modal");
        if (!el) await wait(40);
      }
      if (!el || cancel) return;
      el.addEventListener("wheel", halt, { passive: true });
      el.addEventListener("touchstart", halt, { passive: true });
      await wait(1000);
      if (cancel) return;
      const room = el.scrollHeight - el.clientHeight;
      if (room < 16) return;
      const dip = Math.min(room, 72);
      for (let i = 0; i < 2 && !cancel; i++) {
        await glide(dip, 280);
        await glide(0, 245);
      }
    };
    void run();
    return () => {
      cancel = true;
      cancelAnimationFrame(frame);
      timers.forEach((id) => window.clearTimeout(id));
      el?.removeEventListener("wheel", halt);
      el?.removeEventListener("touchstart", halt);
    };
  }, [scrollHint]);
  return (
    <Dialog.Root
      open
      onOpenChange={(o) => {
        if (!o && !locked) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="scrim" />
        <Dialog.Content
          aria-describedby={undefined}
          className={clsx("modal", drawer && "drawer", className)}
          onOpenAutoFocus={(event) => {
            if (quiet) event.preventDefault();
          }}
        >
          <Dialog.Title className={hide ? "sr-only" : "modal-title"}>
            {title}
          </Dialog.Title>
          {!locked && (
            <Dialog.Close className="close" aria-label="Close">
              <X size={17} />
            </Dialog.Close>
          )}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Pop({
  trigger,
  children,
  align = "end",
  open,
  onOpenChange,
}: {
  trigger: ReactNode;
  children: ReactNode;
  align?: "end" | "start" | "center";
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
}) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          collisionPadding={12}
          sideOffset={7}
          align={align}
          className="popover"
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
export function Item({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <Popover.Close className="menu-item" onClick={onClick}>
      {children}
    </Popover.Close>
  );
}
export function Avatar({
  name,
  src,
  size = 40,
}: {
  name: string;
  src?: string;
  size?: number;
}) {
  return src ? (
    <img
      alt=""
      src={src}
      className="avatar"
      style={{ width: size, height: size }}
    />
  ) : (
    <span className="avatar initials" style={{ width: size, height: size }}>
      {name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")}
    </span>
  );
}
export function Brand() {
  return (
    <span className="brand">
      <img src="/icon.svg" alt="" width={30} height={30} />
      Creators.app
    </span>
  );
}
export function Empty({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      <p>{note}</p>
      {children}
    </div>
  );
}
export function FieldError({ children }: { children?: ReactNode }) {
  return children ? (
    <p role="alert" className="error">
      {children}
    </p>
  ) : null;
}
