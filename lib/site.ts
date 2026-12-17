import { z } from "zod";
import { profileSchema, type Profile, type Config } from "./model";

export const siteFor = (username: string) =>
  "/u/" + encodeURIComponent(username);
export const bookingFor = (username: string) =>
  "/book/" + encodeURIComponent(username);
export const urlSchema = z
  .string()
  .trim()
  .max(500)
  .url()
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password;
    } catch {
      return false;
    }
  }, "Use an HTTPS address.");
export const starter = {
  bio: "Wellness coach · Mindful movement and simple everyday routines.",
  topics: "Yoga, Recipes, Q&A, Travel",
  live: "Live Q&A · Building a slow morning routine",
  posts: [
    {
      text: "Sunday market haul + what’s in my studio bag this week",
      members: false,
      pinned: false,
    },
    {
      text: "Three things I wish someone told me before my first year of teaching yoga. Your body will not look like your students’ bodies. That’s a practice too.",
      members: false,
      pinned: false,
    },
    { text: "My weekly wellness routine", members: true, pinned: true },
  ],
  plans: [
    { name: "Community", price: 199, url: "" },
    { name: "Inner Circle", price: 599, url: "" },
  ],
};
const optionalLink = z.union([z.literal(""), urlSchema]);
export const siteSchema = z.object({
  connect: urlSchema.or(z.literal("")).default(""),
  live: z.string().trim().max(100).default(""),
  liveUrl: optionalLink.default(""),
  showLive: z.boolean().default(true),
  showPlans: z.boolean().default(true),
  showGallery: z.boolean().default(true),
  showTopics: z.boolean().default(true),
  gallery: z
    .array(
      z
        .string()
        .max(95000)
        .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/),
    )
    .max(7)
    .default([]),
  posts: z
    .array(
      z.object({
        text: z.string().trim().max(700),
        members: z.boolean(),
        pinned: z.boolean(),
        updated: z.number().int().min(0).max(8640000000000000).optional(),
      }),
    )
    .max(10)
    .default(() => starter.posts.map((p) => ({ ...p }))),
  plans: z
    .array(
      z.object({
        name: z.string().trim().max(40),
        price: z.number().int().min(0).max(999999),
        url: optionalLink,
      }),
    )
    .max(5)
    .default(() => starter.plans.map((p) => ({ ...p }))),
  published: z.boolean(),
  headline: z.string().trim().max(90),
  about: z.string().trim().max(600),
  topics: z.string().trim().max(150),
  cover: z.union([
    z.literal("gradient"),
    z.literal("wellness"),
    z.literal("plain"),
    z
      .string()
      .max(480000)
      .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/),
  ]),
  links: z
    .array(
      z.object({ label: z.string().trim().min(1).max(48), url: urlSchema }),
    )
    .max(8),
  showCalls: z.boolean(),
  button: z.string().trim().min(1).max(40),
});
export const themeSchema = profileSchema.pick({ color: true, font: true });
export type Site = z.infer<typeof siteSchema>;
export function blankSite(): Site {
  return siteSchema.parse({
    published: true,
    headline: "",
    about: "",
    topics: "",
    cover: "wellness",
    links: [],
    showCalls: true,
    button: "Book a 1:1 call",
  });
}
export type PageData = {
  profile: Profile;
  site: Site;
  services: Config["services"];
};
export function pageData(
  profile: Profile,
  site: Site,
  ready: boolean,
  services: Config["services"],
): PageData {
  return {
    profile,
    site,
    services: ready && site.showCalls ? services.filter((s) => s.enabled) : [],
  };
}
