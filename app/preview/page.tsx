import { DraftPreview } from "@/components/creator-page";
export const metadata = {
  title: "Website preview",
  robots: { index: false, follow: false },
};
export default function Preview() {
  return <DraftPreview />;
}
