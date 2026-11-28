export default function manifest() {
  return {
    name: "The Event Stories Conference Workspace",
    short_name: "TES Events",
    description: "Conference registrations, schedules, entry passes, meals and event updates.",
    start_url: "/admin",
    display: "standalone",
    background_color: "#f5f3f0",
    theme_color: "#121212",
    icons: [
      {
        src: "/conference-logo.webp",
        sizes: "any",
        type: "image/webp",
        purpose: "any",
      },
    ],
    shortcuts: [
      { name: "My schedule", short_name: "Schedule", url: "/my-schedule" },
      { name: "My passes", short_name: "Passes", url: "/my-registrations" },
      { name: "Notifications", short_name: "Updates", url: "/notifications" },
    ],
  };
}
