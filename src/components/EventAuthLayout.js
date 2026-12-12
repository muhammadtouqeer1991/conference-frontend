"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import useEventSession from "@/services/use-event-session";
import { signInDestination } from "@/services/auth-navigation";
import AppIcon from "@/components/AppIcon";
import EventSiteHeader from "@/components/EventSiteHeader";
import "@/app/home.css";
import "@/app/event-auth.css";

export default function EventAuthLayout({ mode, children }) {
  const registering = mode === "register";
  const session = useEventSession();
  const router = useRouter();
  const publicAuth = mode === "login" || mode === "register";
  useEffect(() => {
    if (publicAuth && session.user) {
      const redirectTo = mode === "login" ? new URLSearchParams(window.location.search).get("redirect") : null;
      router.replace(signInDestination(redirectTo, session.user));
    }
    if (!publicAuth && !session.loading && !session.error && !session.user) router.replace("/login?redirect=%2Fchange-password");
  }, [mode, publicAuth, session.user, session.loading, session.error, router]);
  const allowed = !session.loading && !session.error && (publicAuth ? !session.user : Boolean(session.user));
  return <div className="organization-home event-auth">
    <a className="home-skip-link" href="#auth-content">Skip to form</a>
    <EventSiteHeader currentPage={mode} />
    <main className="event-auth-main container" id="auth-content">
      <aside className="event-auth-story" aria-label="Your event journey">
        <span className="eyebrow">THE EVENT STORIES</span>
        <h2>{registering ? <>Every great event<br />starts with<br /><em>your story.</em></> : <>Your next<br />experience<br /><em>starts here.</em></>}</h2>
        <p>{registering ? "Create one secure attendee account to find events, register, follow your schedule and keep your QR pass and meals in one place." : "Welcome back. Your event registration, pass, schedule, meals and notifications are waiting."}</p>
        <ol>
          <li><span>01</span>Create your account</li>
          <li><span>02</span>Open your personal dashboard</li>
          <li><span>03</span>{registering ? "Find and attend events" : "Open your event journey"}</li>
        </ol>
        <div className="event-auth-story-footer"><AppIcon name="calendar-check" /> PEOPLE. PURPOSE. POSSIBILITIES.</div>
      </aside>
      <section className="auth-card event-auth-card" aria-labelledby={allowed ? "auth-title" : undefined}>
        {session.error ? <><p role="alert">{session.error}</p><button className="btn btn-outline-secondary" onClick={session.retry}>Try again</button></> : allowed ? children : <p role="status">Checking your session...</p>}
      </section>
    </main>
    <footer className="event-auth-footer container">The Event Stories &middot; Medical conferences & event experiences</footer>
  </div>;
}
