import PublicBooking from "@/components/public-booking";
export default async function Page({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  return <PublicBooking username={username} />;
}
