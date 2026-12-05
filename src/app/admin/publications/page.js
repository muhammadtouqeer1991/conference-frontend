"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AdminEventScope, { useAdminEventScope } from "@/components/AdminEventScope";
import { api } from "@/services/api";
import { getAllRecords, eventPath } from "@/services/admin-events";
import { getApiError } from "@/services/auth";
import { downloadScientificDocument } from "@/services/scientific";
import { publicationKinds, publicationPayload } from "@/services/publication-input";

const emptyForm = { kind: "abstract_book", title: "", abstract_ids: [], session_ids: [], confirmed: false };

export default function PublicationsPage() {
  const scope = useAdminEventScope();
  return <PublicationsWorkspace key={`${scope.teamId}:${scope.eventId}`} scope={scope} />;
}

function PublicationsWorkspace({ scope }) {
  const [choices, setChoices] = useState(null);
  const [books, setBooks] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [actions, setActions] = useState({});
  const [revision, setRevision] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeTab, setActiveTab] = useState("create");
  const allowed = scope.can("conferences.manage") && scope.can("research.review");
  const base = scope.eventId ? eventPath(scope.teamId, scope.eventId) : "";
  const event = scope.events.find((event) => event.id === scope.eventId);
  useEffect(() => {
    if (!base || !allowed) return;
    let active = true;
    Promise.all([api.get(`${base}/publication-choices`), getAllRecords(`${base}/publications`)])
      .then(([response, records]) => { if (active) { setChoices(response.data.data); setBooks(records); setLoaded(true); } })
      .catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, [base, allowed, revision]);
  async function perform(operation) {
    setBusy(true); setError(""); setNotice("");
    try { await operation(); }
    catch (failure) { setError(failure.response ? getApiError(failure) : failure.message); }
    finally { setBusy(false); }
  }
  function select(section, id, checked) {
    setForm({ ...form, confirmed: false, [section]: checked ? [...form[section], id] : form[section].filter((value) => value !== id) });
  }
  async function generate(event) {
    event.preventDefault();
    await perform(async () => {
      await api.post(`${base}/publications`, publicationPayload(form));
      setForm(emptyForm); setRevision((value) => value + 1);
      setNotice("Immutable private draft saved. Download and review its HTML preview before confirming a public release.");
    });
  }
  async function mutate(book, kind) {
    await perform(async () => {
      await api.post(`${base}/publications/${encodeURIComponent(book.id)}/${kind}`, { confirmed: actions[book.id]?.confirmed || false, reason: actions[book.id]?.reason || "" });
      setActions((value) => ({ ...value, [book.id]: {} })); setRevision((value) => value + 1);
      setNotice(kind === "publish" ? "Release published. Public downloads remain subject to event/source eligibility and author consent." : "Publication revoked. Its private immutable history remains; downloaded copies cannot be recalled.");
    });
  }
  const draftCount = books.filter((book) => book.status === "draft").length;
  const publishedCount = books.filter((book) => book.status === "published").length;
  const revokedCount = books.filter((book) => book.status === "revoked").length;
  const kindHelp = {
    abstract_book: "Accepted abstracts that authors have separately consented to publish.",
    program_book: "Published scientific sessions and their schedule details.",
    proceedings: "Consented abstracts plus published sessions in one digital release.",
  };
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href="/admin/research">Abstracts & peer review</Link></header>
    <section className="workspace-content container">
      <header className="publications-page-heading">
        <div><span className="eyebrow">Scientific publications</span><h1>Books & proceedings</h1><p>Create downloadable conference publications from approved, consented content.</p></div>
        {event && <Link className="btn btn-outline-primary" href={`/conferences/${encodeURIComponent(event.slug)}/publications`}>View public releases</Link>}
      </header>
      <AdminEventScope scope={scope} disabled={busy} />
      {error && <p role="alert" className="alert alert-danger mt-3">{error}</p>}
      {notice && <p role="status" className="alert alert-success mt-3">{notice}</p>}
      {!base && <div className="account-panel d-block publications-empty"><h2>Choose an event</h2><p>Select an event team and event above. Publication sources and release history will load for that event only.</p></div>}
      {base && !allowed && <p className="alert alert-danger" role="alert">This page requires both Manage conferences and Review research permissions in the selected event team.</p>}
      {base && allowed && (!loaded && !error ? <p role="status">Loading publication sources and version history...</p> : choices && <>
        <div className="publications-summary">
          <article><span>01</span><div><small>Private drafts</small><strong>{draftCount}</strong></div></article>
          <article><span>02</span><div><small>Published releases</small><strong>{publishedCount}</strong></div></article>
          <article><span>03</span><div><small>Revoked versions</small><strong>{revokedCount}</strong></div></article>
          <article><span>04</span><div><small>Eligible abstracts</small><strong>{choices.abstracts.length}</strong></div></article>
        </div>
        <nav className="publications-tabs" aria-label="Publication sections">
          <button type="button" className={activeTab === "create" ? "active" : ""} aria-current={activeTab === "create" ? "page" : undefined} onClick={() => setActiveTab("create")}><span>1</span>Create draft</button>
          <button type="button" className={activeTab === "history" ? "active" : ""} aria-current={activeTab === "history" ? "page" : undefined} onClick={() => setActiveTab("history")}><span>2</span>Preview & release <b>{books.length}</b></button>
        </nav>
        {activeTab === "create" && <div className="publications-create-layout">
          <form className="account-panel d-block publications-create-form" onSubmit={generate}>
            <div className="publications-section-heading"><div><span className="eyebrow">Step 1</span><h2>Build a private draft</h2></div><span className="role-tag">Not public</span></div>
            <fieldset disabled={busy}><legend className="visually-hidden">Publication draft content</legend>
              <label className="d-block mb-3">Publication type
                <select className="form-select mt-2" value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value, confirmed: false })}>{Object.entries(publicationKinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
              </label>
              <p className="publications-kind-help">{kindHelp[form.kind]}</p>
              <label className="d-block mb-3">Publication title<input className="form-control mt-2" required maxLength={200} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value, confirmed: false })} placeholder="Example: Conference Abstract Book 2027" /></label>
              {form.kind !== "program_book" && <fieldset className="publications-source-list"><legend>Accepted & consented abstracts <span>{choices.abstracts.length} available</span></legend>
                {!choices.abstracts.length ? <p className="publications-source-empty">No eligible abstracts yet. An abstract must be accepted and the author must separately consent in My research.</p> : choices.abstracts.map((abstract) => <label className="publications-source-option" key={abstract.id}><input type="checkbox" checked={form.abstract_ids.includes(abstract.id)} onChange={(event) => select("abstract_ids", abstract.id, event.target.checked)} /><span><strong>{abstract.title}</strong><small>{abstract.presenting_author} · {abstract.reference}</small></span></label>)}
              </fieldset>}
              {form.kind !== "abstract_book" && <fieldset className="publications-source-list"><legend>Published sessions <span>{choices.sessions.length} available</span></legend>
                {!choices.sessions.length ? <p className="publications-source-empty">No published sessions yet. Publish sessions in Event schedule before creating a program book or proceedings.</p> : choices.sessions.map((session) => <label className="publications-source-option" key={session.id}><input type="checkbox" checked={form.session_ids.includes(session.id)} onChange={(event) => select("session_ids", session.id, event.target.checked)} /><span><strong>{session.title}</strong><small>{new Date(session.starts_at).toLocaleString()}</small></span></label>)}
              </fieldset>}
              <label className="d-flex gap-2 mb-3 publications-confirm"><input type="checkbox" required checked={form.confirmed} onChange={(event) => setForm({ ...form, confirmed: event.target.checked })} /><span>I confirm the selected content for a private immutable draft. This does not publish it.</span></label>
              <button className="btn btn-primary" disabled={!form.confirmed}>Generate private draft</button>
            </fieldset>
          </form>
          <aside className="account-panel d-block publications-guide"><span className="eyebrow">Release rules</span><ol><li><strong>Generate a draft</strong><p>The selected content is frozen into a private version.</p></li><li><strong>Download & inspect</strong><p>Preview the HTML in a browser or print/save it as PDF.</p></li><li><strong>Publish separately</strong><p>Publication is not automatic. Revocation requires an explicit reason.</p></li></ol><p className="publications-guide-note">Private PDFs, reviewer comments and contact details are never included.</p></aside>
        </div>}
        {activeTab === "history" && <section className="publications-history">
          <div className="publications-section-heading"><div><span className="eyebrow">Immutable versions</span><h2>Preview & release history</h2></div></div>
          {!books.length ? <div className="account-panel d-block publications-empty"><h3>No publication versions yet</h3><p>Create a private draft first. It will appear here with download, publish and revoke controls.</p></div> : <div className="publications-history-list">{books.map((book) => <article className="account-panel d-block publication-version-card" key={book.id}>
            <div className="publication-version-heading"><div><span className={`role-tag publication-status-${book.status}`}>{book.status}</span><h3>{book.title}</h3><p>{publicationKinds[book.kind]} · Version {book.version}</p></div><span className="publication-version-number">v{book.version}</span></div>
            <p className="text-secondary publication-version-meta">Generated {new Date(book.generated_at).toLocaleString()}{book.published_at ? ` · Published ${new Date(book.published_at).toLocaleString()}` : ""}</p>
            <button className="btn btn-outline-secondary btn-sm" disabled={busy} onClick={() => perform(async () => {
              await downloadScientificDocument({ download_path: `${base}/publications/${encodeURIComponent(book.id)}/download`, original_name: `${book.kind}-v${book.version}.html` });
              setNotice("Private HTML preview downloaded. Open it in a browser to review or print; it is not a public release.");
            })}>Download private preview</button>
            {book.revocation_reason && <p className="publication-revoke-note">Revocation reason: {book.revocation_reason}</p>}
            {book.status !== "revoked" && <div className="publication-actions">
              <label className="d-block">Revocation reason (required to revoke)<input className="form-control mt-2" minLength={10} maxLength={2000} value={actions[book.id]?.reason || ""} onChange={(event) => setActions({ ...actions, [book.id]: { ...actions[book.id], reason: event.target.value, confirmed: false } })} placeholder="At least 10 characters" /></label>
              <label className="d-flex gap-2 publications-confirm"><input type="checkbox" disabled={busy} checked={actions[book.id]?.confirmed || false} onChange={(event) => setActions({ ...actions, [book.id]: { ...actions[book.id], confirmed: event.target.checked } })} /><span>I reviewed this private preview and confirm the selected action.</span></label>
              <div className="d-flex flex-wrap gap-2">{book.status === "draft" && <button className="btn btn-primary btn-sm" disabled={busy || !actions[book.id]?.confirmed} onClick={() => mutate(book, "publish")}>Publish version {book.version}</button>}
                <button className="btn btn-outline-danger btn-sm" disabled={busy || !actions[book.id]?.confirmed || (actions[book.id]?.reason || "").trim().length < 10} onClick={() => mutate(book, "revoke")}>Revoke version {book.version}</button></div>
            </div>}
          </article>)}</div>}
        </section>}
      </>)}
    </section>
  </main>;
}
