"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getApiError, signOut } from "@/services/auth";
import { submitEventRequest } from "@/services/client-planning";
import EventDashboardShell from "@/components/EventDashboardShell";
import EventRequestForm, { initialEventRequestForm } from "@/components/EventRequestForm";
import ClientRequestDetails from "@/components/ClientRequestDetails";
import AdminWorkspaceSidebar from "@/components/AdminWorkspaceSidebar";
import useEventSession from "@/services/use-event-session";

export default function ClientRequirementPage() {
  const router = useRouter();
  const { user } = useEventSession();
  const companyAdmin = Boolean(user?.organizations?.some((organization) => organization.role === "conference-organizer"));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const [form, setForm] = useState(initialEventRequestForm);
  const formWithoutCompany = (value) => {
    const { organization_id, organization_name, ...rest } = value;
    return rest;
  };
  const hasUnsavedChanges = !submitted
    && JSON.stringify(formWithoutCompany(form)) !== JSON.stringify(formWithoutCompany(initialEventRequestForm));

  async function logout() {
    if (saving || (hasUnsavedChanges && !window.confirm("Sign out and discard any unsent requirements?"))) return;
    await signOut();
    router.replace("/login");
  }

  async function submit(form) {
    setSaving(true); setError("");
    try {
      setSubmitted(await submitEventRequest(form));
    } catch (failure) {
      setError(failure.response ? getApiError(failure) : failure.message);
    } finally { setSaving(false); }
  }

  const content = <div>
    <div className="super-admin-page-heading">
      <div><p className="super-admin-breadcrumb">WORKSPACE <span>/</span> Client requirement form</p>
      <h1>Client requirement form</h1>
      <p>Share the details and arrangements you need. After quotation acceptance, Super Admin assigns this request to your company workspace for event setup.</p></div>
    </div>
    {error && <div className="alert alert-danger" role="alert">{error}</div>}
    {submitted ? <>
      <div className="alert alert-success" role="status">Requirement {submitted.reference} submitted successfully. Super Admin will review your brief, prepare a quotation and assign the accepted event to the company workspace.</div>
      <article className="account-panel d-block"><ClientRequestDetails request={submitted} /></article>
      <Link className="btn btn-primary mt-4" href="/event-requests">View my requirements</Link>
      <button className="btn btn-outline-secondary mt-4 ms-2" onClick={() => { setForm(initialEventRequestForm); setSubmitted(null); setFormKey((value) => value + 1); }}>Create another requirement</button>
      <Link className="btn btn-outline-secondary mt-4 ms-2" href="/admin">Back to dashboard</Link>
    </> : <EventRequestForm key={formKey} form={form} setForm={setForm} saving={saving} onSubmit={submit} onCancel={() => {
      if (!hasUnsavedChanges || window.confirm("Discard your unsent requirements and return to the dashboard?")) router.push("/admin");
    }} />}
  </div>;

  return <EventDashboardShell superAdmin={companyAdmin} disabled={saving} onLogout={logout} onDashboardNavigate={(event) => {
    if (hasUnsavedChanges && !window.confirm("Discard your unsent requirements and leave this form?")) event.preventDefault();
  }}>
    {companyAdmin ? <div className="super-admin-layout"><AdminWorkspaceSidebar section="client-requests" /><div className="super-admin-main event-management-workspace">{content}</div></div> : content}
  </EventDashboardShell>;
}
