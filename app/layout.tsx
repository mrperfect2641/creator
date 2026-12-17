import "@fontsource-variable/inter";
import "@fontsource-variable/geist";
import "@fontsource-variable/figtree";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/urbanist";
import "react-day-picker/style.css";
import "./globals.css";
export const metadata = {
  title: "Creators.app — Bookings",
  description: "Set your hours, manage requests and meet your community.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
