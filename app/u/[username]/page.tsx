import { cache } from "react";
import { notFound } from "next/navigation";
import { getPool } from "@/lib/auth";
import { profileSchema } from "@/lib/model";
import { blankSite, siteSchema, pageData } from "@/lib/site";
import { CreatorPage } from "@/components/creator-page";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ username: string }> };
async function loadRecord(username: string) {
  const query = () =>
    getPool().query(
      `SELECT data->'profile' AS profile, data->'site' AS site, data->'ready' AS ready, data->'config'->'services' AS services FROM creators WHERE username=$1`,
      [username.toLowerCase()],
    );
  try {
    return await query();
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!/terminated|timeout|ECONNRESET|ECONNREFUSED/i.test(message)) throw error;
    return query();
  }
}
const readSite = cache(async (username: string) => {
  const {
    rows: [record],
  } = await loadRecord(username);
  if (!record?.profile || !(record.site?.published ?? record.ready)) notFound();
  return pageData(
    profileSchema.parse(record.profile),
    siteSchema.parse(record.site ?? blankSite()),
    record.ready,
    record.services,
  );
});
export async function generateMetadata({ params }: Props) {
  const { profile, site } = await readSite((await params).username);
  return {
    title: profile.first + " " + profile.last + " · Creators.app",
    description:
      site.headline ||
      site.about.slice(0, 160) ||
      "Visit @" + profile.username + " on Creators.app.",
  };
}
export default async function Website({ params }: Props) {
  const data = await readSite((await params).username);
  return <CreatorPage data={data} />;
}
