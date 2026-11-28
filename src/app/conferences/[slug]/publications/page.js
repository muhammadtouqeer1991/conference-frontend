"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import EventSiteHeader from "@/components/EventSiteHeader";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";
import { downloadScientificDocument } from "@/services/scientific";
import { publicationKinds } from "@/services/publication-input";
import "@/app/home.css";
import "../../public-events.css";

function PublicPublications() {
  const { slug } = useParams();
  return <PublicationReleases key={slug} slug={slug} />;
}

function PublicationReleases({ slug }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    api.get(`/conferences/${encodeURIComponent(slug)}/publications`)
      .then((response) => { if (active) setResult(response.data); })
      .catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [slug]);
  async function download(book) {
    setBusy(true); setError("");
    try { await downloadScientificDocument({ download_path: `/conferences/${encodeURIComponent(slug)}/publications/${encodeURIComponent(book.id)}/download`, original_name: `${book.kind}-v${book.version}.html` }); }
    catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }

  return <main id="public-events-content" className="workspace-content public-events-content container">
      <nav className="d-flex flex-wrap gap-3 mb-4" aria-label="Publication navigation"><Link href="/conferences">Browse conferences</Link><Link href={`/conferences/${encodeURIComponent(slug)}`}>Current event page</Link></nav>
      <h1>{result?.conference_name || "Conference"} / publication releases</h1>
      <p>Download selected abstract books, program books and digital proceedings as HTML. Open the file in your browser to print or Save as PDF. Each release is an immutable dated snapshot, not the live program. Only explicitly released eligible versions appear. Private research PDFs and reviewer/contact data are excluded. Recheck availability for withdrawals; previously downloaded copies cannot be recalled.</p>
      {error && <p role="alert" className="alert alert-danger">{error}</p>}
      {!result && !error ? <p role="status">Loading released publications...</p> : result && (!result.data.length ? <p>No public publication releases currently available.</p> : <div className="d-grid gap-3">{result.data.map((book) => <article className="account-panel d-block" key={book.id}>
        <h2 className="h4">{book.title}</h2><p>{publicationKinds[book.kind]} / v{book.version} / released {new Date(book.published_at).toLocaleString()}</p>
        <button className="btn btn-outline-primary" disabled={busy} onClick={() => download(book)}>Download {publicationKinds[book.kind]} v{book.version}</button>
      </article>)}</div>)}
  </main>;
}

export default function PublicPublicationsPage() {
  return <div className="organization-home public-events"><a className="home-skip-link" href="#public-events-content">Skip to publications</a><EventSiteHeader /><Suspense fallback={<main id="public-events-content" className="container public-events-content"><p role="status">Loading publication releases...</p></main>}><PublicPublications /></Suspense></div>;
}
