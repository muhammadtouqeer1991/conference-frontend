"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getApiError, signOut } from "@/services/auth";
import AppIcon from "@/components/AppIcon";
import { hasStaffDuties } from "@/services/workspace";
import { isSpeakerOnly } from "@/services/auth-navigation";

export default function EventAccountMenu({ user, onLogout, onNavigate, disabled = false }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const root = useRef(null);
  const trigger = useRef(null);
  const speakerOnly = isSpeakerOnly(user);

  useEffect(() => {
    function outside(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    function escape(event) {
      if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  async function logout() {
    setError(""); setBusy(true);
    try {
      if (onLogout) await onLogout();
      else { await signOut(); router.replace("/login"); }
    } catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }

  return <div className="event-account" ref={root}>
    <button ref={trigger} className="event-account-trigger" aria-expanded={open} aria-controls="event-account-links" disabled={disabled || busy} onClick={() => setOpen(!open)}>
      <span className="event-account-avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
      <span className="event-account-name">{user.name}</span><span aria-hidden="true" className="event-account-chevron"><AppIcon name="arrow-right" /></span>
    </button>
    {open && <nav className="event-account-dropdown" id="event-account-links" aria-label="Your account">
      <Link href="/admin" onClick={(event) => {
        if (disabled) { event.preventDefault(); return; }
        onNavigate?.(event);
        if (!event.defaultPrevented) setOpen(false);
      }}>{speakerOnly ? "Speaker workspace" : "Dashboard"}</Link>
      {speakerOnly ? <>
      <Link href="/my-speaker-applications" onClick={() => setOpen(false)}>My speaker applications</Link>
      <Link href="/my-faculty" onClick={() => setOpen(false)}>Faculty declarations & duties</Link>
      <Link href="/my-schedule" onClick={() => setOpen(false)}>My assigned sessions</Link>
      </> : <Link href="/my-registrations" onClick={(event) => {
        if (disabled) { event.preventDefault(); return; }
        onNavigate?.(event);
        if (!event.defaultPrevented) setOpen(false);
      }}>My registrations &amp; passes</Link>}
      {hasStaffDuties(user) && <Link href="/my-staff-assignments" onClick={(event) => {
        if (disabled) { event.preventDefault(); return; }
        onNavigate?.(event);
        if (!event.defaultPrevented) setOpen(false);
      }}>My event duties</Link>}
      <Link href="/change-password" onClick={(event) => {
        if (disabled) { event.preventDefault(); return; }
        onNavigate?.(event);
        if (!event.defaultPrevented) setOpen(false);
      }}>Change password</Link>
      <button disabled={disabled || busy} onClick={logout}>{busy ? "Logging out..." : "Logout"}</button>
      {error && <p role="alert">{error}</p>}
    </nav>}
  </div>;
}
