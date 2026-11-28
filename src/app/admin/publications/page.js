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
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link><Link href="/admin/research">Research review</Link></header>
    <section className="workspace-content container">
      <h1>Abstract books, program books & proceedings</h1>
      <p className="text-secondary">Curated immutable HTML releases, printable through a browser&apos;s Print / Save as PDF. Private research/presentation PDFs and review/contact data are never included. This is not full-paper proceedings or a live schedule.</p>
      <AdminEventScope scope={scope} disabled={busy} />
      {event && <Link href={`/conferences/${encodeURIComponent(event.slug)}/publications`}>View public releases</Link>}
      {error && <p role="alert" className="alert alert-danger mt-3">{error}</p>}{notice && <p role="status" className="alert alert-success mt-3">{notice}</p>}
      {base && !allowed && <p role="alert">Both Manage conferences and Review research permissions in this event team are required.</p>}
      {base && allowed && (!loaded && !error ? <p role="status">Loading publication sources/history...</p> : choices && <>
        <form className="account-panel d-block" onSubmit={generate}>
          <h2 className="h4">Generate private draft</h2>
          <fieldset disabled={busy}><legend className="visually-hidden">Publication draft content</legend>
            <label className="d-block mb-3">Publication kind<select className="form-select" value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value, confirmed: false })}>{Object.entries(publicationKinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="d-block mb-3">Publication title<input className="form-control" required maxLength={200} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value, confirmed: false })} /></label>
            {form.kind !== "program_book" && <fieldset className="mb-3"><legend className="h6">Consented accepted abstracts (up to 500)</legend>{!choices.abstracts.length ? <p>Authors must separately consent in My research before accepted abstracts become selectable.</p> : choices.abstracts.map((abstract) => <label className="d-flex gap-2 mb-2" key={abstract.id}><input type="checkbox" checked={form.abstract_ids.includes(abstract.id)} onChange={(event) => select("abstract_ids", abstract.id, event.target.checked)} />{abstract.title} / {abstract.presenting_author} / {abstract.reference}</label>)}</fieldset>}
            {form.kind !== "abstract_book" && <fieldset className="mb-3"><legend className="h6">Published sessions (up to 500)</legend>{!choices.sessions.length ? <p>Publish sessions in Event schedule first.</p> : choices.sessions.map((session) => <label className="d-flex gap-2 mb-2" key={session.id}><input type="checkbox" checked={form.session_ids.includes(session.id)} onChange={(event) => select("session_ids", session.id, event.target.checked)} />{session.title} / {new Date(session.starts_at).toLocaleString()}</label>)}</fieldset>}
            <label className="d-flex gap-2 mb-3"><input type="checkbox" required checked={form.confirmed} onChange={(event) => setForm({ ...form, confirmed: event.target.checked })} />I confirm this selected content for a private immutable draft, not an automatic public release.</label>
            <button className="btn btn-primary" disabled={!form.confirmed}>Generate draft version</button>
          </fieldset>
        </form>
        <section className="mt-4"><h2 className="h4">Version and release history</h2>
          {!books.length ? <p>No publication versions yet.</p> : <div className="d-grid gap-3">{books.map((book) => <article className="account-panel d-block" key={book.id}>
            <h3 className="h5">{book.title} / {publicationKinds[book.kind]} v{book.version}</h3>
            <p>{book.status} / generated {new Date(book.generated_at).toLocaleString()}{book.published_at ? ` / released ${new Date(book.published_at).toLocaleString()}` : ""}</p>
            <button className="btn btn-outline-secondary btn-sm" disabled={busy} onClick={() => perform(async () => {
              await downloadScientificDocument({ download_path: `${base}/publications/${encodeURIComponent(book.id)}/download`, original_name: `${book.kind}-v${book.version}.html` });
              setNotice("Private HTML preview downloaded. Open it in your browser to review or print; it is not a public release.");
            })}>Download private preview v{book.version}</button>
            {book.revocation_reason && <p className="mt-2">Revocation: {book.revocation_reason}</p>}
            {book.status !== "revoked" && <div className="mt-3">
              <label className="d-block mb-2">Revocation reason for v{book.version}<input className="form-control" minLength={10} maxLength={2000} value={actions[book.id]?.reason || ""} onChange={(event) => setActions({ ...actions, [book.id]: { ...actions[book.id], reason: event.target.value, confirmed: false } })} /></label>
              <label className="d-flex gap-2 mb-2"><input type="checkbox" disabled={busy} checked={actions[book.id]?.confirmed || false} onChange={(event) => setActions({ ...actions, [book.id]: { ...actions[book.id], confirmed: event.target.checked } })} />I reviewed the private preview and confirm the chosen release/revocation action for v{book.version}.</label>
              <div className="d-flex flex-wrap gap-2">{book.status === "draft" && <button className="btn btn-primary btn-sm" disabled={busy || !actions[book.id]?.confirmed} onClick={() => mutate(book, "publish")}>Publish release v{book.version}</button>}
                <button className="btn btn-outline-danger btn-sm" disabled={busy || !actions[book.id]?.confirmed || (actions[book.id]?.reason || "").trim().length < 10} onClick={() => mutate(book, "revoke")}>Revoke version {book.version}</button></div>
            </div>}
          </article>)}</div>}
        </section>
      </>)}
    </section>
  </main>;
}
