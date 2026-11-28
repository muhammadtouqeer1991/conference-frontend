"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import FacultyWorkflow from "@/components/FacultyWorkflow";
import FacultyLogistics from "@/components/FacultyLogistics";
import EventDashboardShell from "@/components/EventDashboardShell";
import { getCurrentUser, getApiError } from "@/services/auth";

export default function MyFacultyPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getCurrentUser().then(() => { if (active) setReady(true); }).catch((failure) => {
      if (active) { if (failure.response?.status === 401) router.replace("/login"); else setError(getApiError(failure)); }
    });
    return () => { active = false; };
  }, [router]);
  return <EventDashboardShell personal><section className="workspace-content personal-tool-content">
    <h1>My faculty declarations & duties</h1>
    <p><Link href="/my-speaker-applications">My speaker applications</Link></p>
    {error && <p role="alert" className="alert alert-danger">{error}</p>}
    {ready ? <><FacultyWorkflow /><FacultyLogistics /></> : !error && <p role="status">Loading your account...</p>}
  </section></EventDashboardShell>;
}
