"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import EventDashboardShell from "@/components/EventDashboardShell";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";

export default function MySecurityPage() {
  const router = useRouter();
  const [status, setStatus] = useState(null);
  const [setup, setSetup] = useState(null);
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [setupCode, setSetupCode] = useState("");
  const [manageCode, setManageCode] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadStatus() {
    const response = await api.get("/auth/two-factor");
    setStatus(response.data.data);
  }

  useEffect(() => {
    let active = true;
    api.get("/auth/two-factor").then((response) => { if (active) setStatus(response.data.data); })
      .catch((failure) => {
        if (!active) return;
        if (failure.response?.status === 401) router.replace("/login");
        else setError(getApiError(failure));
      }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [router]);

  async function perform(action, message) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await action();
      if (result?.recovery_codes) setRecoveryCodes(result.recovery_codes);
      if (result?.enabled !== undefined) setStatus(result);
      await loadStatus();
      setNotice(message);
      return result;
    } catch (failure) {
      setError(getApiError(failure));
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function startSetup() {
    const result = await perform(async () => (await api.post("/auth/two-factor/setup")).data.data, "Authenticator setup started. Confirm a fresh code before enabling two-factor sign-in.");
    if (result) setSetup(result);
  }

  async function enable(event) {
    event.preventDefault();
    const result = await perform(async () => (await api.post("/auth/two-factor/enable", { code: setupCode })).data.data, "Two-factor authentication enabled. Save these recovery codes now; they will not be shown again.");
    if (result) {
      setSetup(null);
      setSetupCode("");
    }
  }

  async function rotateCodes(event) {
    event.preventDefault();
    const result = await perform(async () => (await api.post("/auth/two-factor/recovery-codes", { code: manageCode })).data.data, "Recovery codes replaced. Save the new set; previous codes no longer work.");
    if (result) setManageCode("");
  }

  async function disable(event) {
    event.preventDefault();
    const result = await perform(async () => (await api.post("/auth/two-factor/disable", { password, code: manageCode })).data.data, "Two-factor authentication disabled.");
    if (result) {
      setPassword("");
      setManageCode("");
      setRecoveryCodes([]);
    }
  }

  return <EventDashboardShell personal>
    <section className="workspace-content personal-tool-content"><h1>Account security</h1>
      <p className="form-flow-note mb-4">Add an authenticator app as a second sign-in factor. This is optional and available to any signed-in user. Email delivery is not required.</p>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {loading ? <p role="status">Loading security settings...</p> : status && <>
        <section className="account-panel d-block mb-4"><h2 className="h4">Authenticator two-factor sign-in</h2>
          <p>Status: <strong>{status.enabled ? "Enabled" : "Not enabled"}</strong>{status.enabled_at && <> since {new Date(status.enabled_at).toLocaleDateString()}</>}</p>
          {!status.enabled && !setup && <button className="btn btn-primary" disabled={busy} onClick={startSetup}>Set up authenticator</button>}
          {setup && <form onSubmit={enable}>
            <p>Add this account to an authenticator app using the manual secret or the otpauth URI, then enter its current 6-digit code to confirm setup. Treat both values as passwords.</p>
            <div className="mb-3" aria-label="Authenticator setup QR code"><QRCodeSVG value={setup.otpauth_uri} size={192} /></div>
            <label className="d-block mb-2">Manual setup secret<input className="form-control font-monospace" readOnly value={setup.secret} /></label>
            <label className="d-block mb-3">Authenticator URI<input className="form-control font-monospace" readOnly value={setup.otpauth_uri} /></label>
            <label className="d-block mb-3">6-digit authenticator code<input className="form-control" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={setupCode} onChange={(event) => setSetupCode(event.target.value)} /></label>
            <button className="btn btn-primary" disabled={busy}>Confirm and enable</button>
            <button type="button" className="btn btn-outline-secondary ms-2" disabled={busy} onClick={() => { setSetup(null); setSetupCode(""); }}>Hide setup details</button>
          </form>}
          {status.enabled && <p>Unused recovery codes remaining: <strong>{status.recovery_codes_remaining}</strong></p>}
        </section>
        {recoveryCodes.length > 0 && <section className="alert alert-warning" role="alert"><h2 className="h5">Save these recovery codes now</h2>
          <p>Each code works once. They are stored only as password hashes and cannot be displayed again. Keep them somewhere private and separate from your authenticator device.</p>
          <ul className="font-monospace">{recoveryCodes.map((code) => <li key={code}>{code}</li>)}</ul>
          <button className="btn btn-outline-secondary btn-sm" onClick={() => setRecoveryCodes([])}>Hide recovery codes</button>
        </section>}
        {status.enabled && <section className="account-panel d-block mb-4"><h2 className="h4">Replace recovery codes</h2>
          <p>Enter a fresh authenticator code. All previous recovery codes will be invalidated immediately.</p>
          <form onSubmit={rotateCodes}><label className="d-block mb-3">6-digit authenticator code<input className="form-control" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={manageCode} onChange={(event) => setManageCode(event.target.value)} /></label>
            <button className="btn btn-outline-primary" disabled={busy}>Generate new recovery codes</button></form>
        </section>}
        {status.enabled && <section className="account-panel d-block"><h2 className="h4">Disable two-factor sign-in</h2>
          <p>Confirm your password and a current authenticator code or an unused recovery code. This affects future sign-ins only.</p>
          <form onSubmit={disable}><label className="d-block mb-3">Current password<input className="form-control" required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
            <label className="d-block mb-3">Authenticator or recovery code<input className="form-control" required autoComplete="one-time-code" value={manageCode} onChange={(event) => setManageCode(event.target.value)} /></label>
            <button className="btn btn-outline-danger" disabled={busy}>Disable two-factor authentication</button></form>
        </section>}
      </>}
    </section>
  </EventDashboardShell>;
}
