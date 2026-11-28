"use client";

import Link from "next/link";
import Image from "next/image";
import AppIcon from "@/components/AppIcon";
import EventAccountMenu from "@/components/EventAccountMenu";
import useEventSession from "@/services/use-event-session";

export function EventSiteBrand({ disabled = false, onNavigate }) {
  return <Link className="home-brand" href="/" aria-label="The Event Stories home" aria-disabled={disabled} onClick={(event) => { if (disabled) event.preventDefault(); else onNavigate?.(event); }}>
    <span className="home-logo"><Image src="/conference-logo.webp" alt="The Event Stories conference organization logo" width={406} height={209} priority unoptimized /></span>
    <span className="home-brand-caption">MEDICAL CONFERENCES<br />& EVENT EXPERIENCES</span>
  </Link>;
}

export default function EventSiteHeader({ currentPage }) {
  const session = useEventSession();
  return <header className="home-header">
    <nav className="home-nav container" aria-label="Main navigation">
      <EventSiteBrand />
      <div className="home-nav-links">
        <Link href="/#about">About us</Link><Link href="/#participate">Why join</Link><Link href="/#events">Events</Link><Link href="/#planning">Plan an event</Link>
      </div>
      <div className="home-nav-actions">
        {session.loading ? <span className="event-session-placeholder" aria-hidden="true" /> : session.error ? <div className="event-session-error"><span role="alert">{session.error}</span><button type="button" onClick={session.retry}>Retry</button></div> : session.user ? <EventAccountMenu user={session.user} /> : <>
        <Link href="/login" aria-current={currentPage === "login" ? "page" : undefined}>Sign in</Link>
        <Link className="btn btn-primary" href="/register" aria-current={currentPage === "register" ? "page" : undefined}>Sign up <AppIcon name="arrow-right" /></Link>
        </>}
      </div>
    </nav>
  </header>;
}
