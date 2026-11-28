"use client";

import { useState } from "react";
import { getApiError } from "@/services/auth";
import { uploadScientificFile, downloadScientificDocument } from "@/services/scientific";
import { scientificFileError } from "@/services/scientific-file-input";

export default function ScientificDocuments({ documents = [], uploadPath, sessionId, label = "Research paper", lockedReason, onUploaded }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [inputKey, setInputKey] = useState(0);
  async function upload(event) {
    event.preventDefault(); setError(""); setNotice("");
    const validation = scientificFileError(file);
    if (validation) { setError(validation); return; }
    setBusy(true);
    try {
      const uploaded = await uploadScientificFile(uploadPath, file, sessionId);
      onUploaded(uploaded); setFile(null); setInputKey((value) => value + 1);
      setNotice(`PDF version ${uploaded.version} saved privately. Earlier versions are preserved.`);
    } catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  async function download(document) {
    setError(""); setBusy(true);
    try { await downloadScientificDocument(document); }
    catch (failure) { setError(getApiError(failure)); }
    finally { setBusy(false); }
  }
  return <section className="border-top pt-3 mt-3">
    <h3 className="h6">{label} — private PDF</h3>
    {error && <p role="alert" className="alert alert-danger">{error}</p>}{notice && <p role="status" className="alert alert-success">{notice}</p>}
    {documents.length ? <ul className="list-unstyled">{[...documents].sort((a, b) => b.version - a.version).map((document, index) => <li key={document.id} className="d-flex flex-wrap align-items-center gap-2 mb-2"><button className="btn btn-outline-secondary btn-sm" disabled={busy} onClick={() => download(document)}>Download {document.original_name} — v{document.version}{index === 0 ? " (Latest)" : ""}</button><small>{(document.size_bytes / 1024).toFixed(1)} KB · {new Date(document.uploaded_at).toLocaleString()}</small></li>)}</ul> : <p className="small text-secondary">No PDF uploaded.</p>}
    {uploadPath ? <form onSubmit={upload}><p className="small text-secondary">PDF only, maximum 10 MB. Uploading again creates a new version; it does not erase an earlier reviewed file. Remove patient-identifying information. Files are not public and are not malware-scanned.</p><label className="d-block mb-2">{label} file<input key={inputKey} type="file" accept=".pdf,application/pdf" className="form-control mt-1" disabled={busy} required onChange={(event) => setFile(event.target.files[0] || null)} /></label><button className="btn btn-outline-primary btn-sm" disabled={busy || !file}>{busy ? "Saving..." : `Upload ${label.toLowerCase()}`}</button></form> : lockedReason && <p className="small text-secondary">{lockedReason}</p>}
  </section>;
}
