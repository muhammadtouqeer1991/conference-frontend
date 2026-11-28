import "bootstrap/dist/css/bootstrap.min.css";
import "@fortawesome/fontawesome-svg-core/styles.css";
import "./globals.css";
import { EventSessionProvider } from "@/services/use-event-session";

export const metadata = {
  title: "The Event Stories | Conference Workspace",
  description: "Manage medical conference registrations, schedules, entry passes, meals and event updates.",
  applicationName: "The Event Stories",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "TES Events",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#121212",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body><EventSessionProvider>{children}</EventSessionProvider></body>
    </html>
  );
}
