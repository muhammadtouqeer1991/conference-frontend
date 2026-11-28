import Link from "next/link";
import Image from "next/image";
import AppIcon from "@/components/AppIcon";
import UpcomingConferences from "@/components/UpcomingConferences";
import EventSiteHeader, { EventSiteBrand } from "@/components/EventSiteHeader";
import EventDashboardLink from "@/components/EventDashboardLink";
import "./home.css";

export const metadata = {
  title: "The Event Stories | Medical Conferences & Event Organization",
  description: "Bring your next medical conference to life with The Event Stories. Discover scientific events, connect with the healthcare community, and plan your event.",
};

const experiences = [
  { number: "01", icon: "user-doctor", title: "People worth meeting", text: "Connect with clinicians, researchers and the people shaping healthcare.", href: "/conferences", action: "Discover conferences" },
  { number: "02", icon: "heart-pulse", title: "Ideas worth sharing", text: "Explore scientific programs and exchange perspectives with the medical community." },
  { number: "03", icon: "building", title: "Events worth creating", text: "From venue and registration to production and hospitality, share what your event needs.", href: "/admin", action: "Plan your event" },
];
const planningSteps = [
  ["01", "Make it yours", "Create an account and open your personal dashboard."],
  ["02", "Tell us your vision", "Choose Create requirement. Share your audience, services, dates and budget."],
  ["03", "Shape the details", "The team reviews your brief and prepares an itemized quotation."],
  ["04", "Move forward together", "Review and approve the quotation before private event setup."],
];

export default function Home() {
  return <main className="landing-page organization-home">
    <a className="home-skip-link" href="#home-content">Skip to content</a>
    <EventSiteHeader />

    <section className="home-hero" id="home-content" aria-labelledby="home-title">
      <Image className="home-hero-photo" src="/conference-gathering.jpg" alt="" fill sizes="100vw" priority unoptimized />
      <div className="home-hero-lines" aria-hidden="true" />
      <div className="container home-hero-grid">
        <div className="home-hero-copy">
          <span className="eyebrow"><span /> BRINGING THE MEDICAL COMMUNITY TOGETHER</span>
          <h1 id="home-title">Great minds.<br />Shared purpose.<br /><em>Remarkable events.</em></h1>
          <div className="home-hero-intro">
          <p>From the first idea to the final applause.<br />Create meaningful medical conferences and experiences that bring people closer.</p>
          <div className="home-hero-actions">
            <EventDashboardLink className="btn btn-primary btn-lg">Organize an event <AppIcon name="arrow-right" /></EventDashboardLink>
            <Link className="home-text-link" href="/conferences">Explore conferences <AppIcon name="arrow-right" /></Link>
          </div>
          </div>
        </div>
        <div className="home-hero-seal" aria-hidden="true"><span>YOUR VISION</span><AppIcon name="arrow-right" /><span>OUR SHARED STAGE</span></div>
      </div>
      <div className="container home-hero-bottom"><span>CONFERENCES &middot; EXHIBITIONS &middot; CME / CPD</span><a href="#about">Discover our story <span><AppIcon name="arrow-right" /></span></a></div>
    </section>

    <section className="home-focus-strip" aria-label="Event formats">
      <div className="container"><span>MEDICAL CONFERENCES</span><span aria-hidden="true">+</span><span>SCIENTIFIC SEMINARS</span><span aria-hidden="true">+</span><span>EXHIBITIONS</span><span aria-hidden="true">+</span><span>CME / CPD ACTIVITIES</span></div>
    </section>

    <section className="home-about-section" id="about" aria-labelledby="about-title">
      <div className="container home-about-grid">
        <div className="home-about-mark">
          <span className="home-about-letter" aria-hidden="true">E</span>
          <span className="eyebrow">THE EVENT STORIES</span>
          <strong>Every event<br />has a story.<br /><em>Make yours<br />matter.</em></strong>
          <span className="home-about-caption">PEOPLE. PURPOSE. POSSIBILITIES.</span>
        </div>
        <div>
          <span className="eyebrow">01 / ABOUT US</span>
          <h2 id="about-title">A meeting of minds.<br />A world of possibilities.</h2>
          <p>Meaningful events start with a clear purpose. We bring the medical community together for scientific exchange, professional connections and shared discovery.</p>
          <p>Planning an event of your own? Share your vision through your dashboard. From registration and audiovisual production to accommodation and exhibition arrangements, your requirement brief helps the team understand the experience you want to create.</p>
          <div className="home-about-features"><span><AppIcon name="calendar-check" /> Thoughtful planning</span><span><AppIcon name="user-doctor" /> Community first</span></div>
          <div className="home-services"><span>Registration & QR entry</span><span>Stage & audiovisual</span><span>Exhibition & branding</span><span>Hospitality & accommodation</span></div>
          <EventDashboardLink className="home-text-link">Let&apos;s plan something meaningful <AppIcon name="arrow-right" /></EventDashboardLink>
        </div>
      </div>
    </section>

    <section className="home-participate-section" id="participate" aria-labelledby="participate-title">
      <div className="container">
        <div className="home-section-heading"><div><span className="eyebrow">02 / WHY JOIN US</span><h2 id="participate-title">Be where the<br /><em>conversation begins.</em></h2></div><p>Learn something new. Share your perspective.<br />Create space for the next great idea.</p></div>
        <div className="row g-4">{experiences.map((item) => <div className="col-md-4" key={item.number}>
          <article className="home-experience-card"><div><span className="home-experience-icon"><AppIcon name={item.icon} /></span><span className="home-card-number">{item.number}</span></div><h3>{item.title}</h3><p>{item.text}</p>{item.href === "/admin" ? <EventDashboardLink className="home-text-link">{item.action} <AppIcon name="arrow-right" /></EventDashboardLink> : item.href && <Link className="home-text-link" href={item.href}>{item.action} <AppIcon name="arrow-right" /></Link>}</article>
        </div>)}</div>
      </div>
    </section>

    <section className="home-events-section" id="events" aria-labelledby="events-title">
      <div className="container">
        <div className="home-section-heading"><div><span className="eyebrow">03 / UPCOMING CONFERENCES</span><h2 id="events-title">Your next experience<br />starts here.</h2><p>Explore published events. Find dates, venues and available scientific programs on each event page.</p></div><Link className="home-text-link" href="/conferences">View all conferences <AppIcon name="arrow-right" /></Link></div>
        <UpcomingConferences />
        <div className="home-program-note"><AppIcon name="calendar-days" /><p><strong>Looking for the conference schedule?</strong> Open an event to see its published sessions and program details.</p></div>
      </div>
    </section>

    <section className="home-planning-section" id="planning" aria-labelledby="planning-title">
      <div className="container">
        <div className="home-section-heading"><div><span className="eyebrow">04 / FROM VISION TO EVENT</span><h2 id="planning-title">Your event.<br /><em>Let&apos;s make it happen.</em></h2></div><EventDashboardLink className="btn btn-primary">Start from my dashboard <AppIcon name="arrow-right" /></EventDashboardLink></div>
        <ol className="home-planning-steps">{planningSteps.map(([number, title, text]) => <li key={number}><span>{number}</span><h3>{title}</h3><p>{text}</p></li>)}</ol>
      </div>
    </section>

    <section className="home-community-section" aria-labelledby="community-title"><div className="container"><div><span className="eyebrow">GOOD THINGS START WITH A CONNECTION</span><h2 id="community-title">Bring the idea.<br />Build the experience.</h2><p>Your next event starts in your dashboard.</p></div><EventDashboardLink className="btn btn-primary btn-lg">Let&apos;s get started <AppIcon name="arrow-right" /></EventDashboardLink></div></section>
    <footer className="home-footer"><div className="container">
      <div className="home-footer-top"><div><EventSiteBrand /><p>Bringing people, purpose and possibilities together.</p></div></div>
      <div className="home-footer-bottom"><span>Medical conferences & event organization</span><span>Connect. Inspire. Advance.</span><a href="https://unsplash.com/license" target="_blank" rel="noreferrer">Venue photography: Unsplash</a></div>
    </div></footer>
  </main>;
}
