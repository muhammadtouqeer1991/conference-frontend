"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { getApiError } from "@/services/auth";

export default function GatewaySettingsPage() {
  const [provider, setProvider] = useState("not_selected");
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    api.get("/admin/payment-gateway").then((response) => {
      if (active) { setProvider(response.data.data.provider); setLoaded(true); }
    }).catch((failure) => { if (active) setError(getApiError(failure)); });
    return () => { active = false; };
  }, []);
  async function save(event) {
    event.preventDefault(); setError(""); setNotice(""); setSaving(true);
    try {
      await api.put("/admin/payment-gateway", { provider });
      setNotice("Gateway preference saved. Online payments remain disabled until provider integration and credentials are configured and tested.");
    } catch (failure) { setError(getApiError(failure)); }
    finally { setSaving(false); }
  }
  return <main className="workspace-page"><header className="workspace-header"><Link href="/admin">Dashboard</Link></header><section className="workspace-content container">
    <h1>Payment gateway settings</h1>
    <p className="form-flow-note mb-4"><strong>Online payments: disabled - not configured.</strong> Events can operate without a gateway: switch Require payment OFF to issue passes on approval, or use free registration categories. Verified manual payments are available in Finance.</p>
    {error && <div role="alert" className="alert alert-danger">{error}</div>}
    {notice && <div role="status" className="alert alert-success">{notice}</div>}
    {loaded && <form className="account-panel d-block" onSubmit={save}>
      <h2>Choose your planned gateway</h2>
      <label className="d-block mb-3">Payment gateway<select className="form-select mt-2" value={provider} onChange={(event) => setProvider(event.target.value)}>
        <option value="not_selected">Decide later</option><option value="stripe">Stripe</option><option value="jazzcash">JazzCash</option><option value="easypaisa">Easypaisa</option><option value="payfast">PayFast</option><option value="other">Other provider</option>
      </select></label>
      <p className="text-secondary">This saves your provider preference only. When details are available, configure the matching provider integration, secure credentials, callback verification and test transactions before enabling online payments. Do not enter keys or passwords in notes or source code.</p>
      <button className="btn btn-primary" disabled={saving}>Save gateway preference</button>
    </form>}
    <Link href="/admin/finance" className="btn btn-outline-secondary mt-3">Open invoices & payments</Link>
  </section></main>;
}
