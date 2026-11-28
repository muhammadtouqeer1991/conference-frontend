"use client";

import Link from "next/link";
import useEventSession from "@/services/use-event-session";

export default function EventDashboardLink({ children, ...props }) {
  const session = useEventSession();
  return <Link {...props} href={session.user ? "/admin" : "/login?redirect=%2Fadmin"}>{children}</Link>;
}
