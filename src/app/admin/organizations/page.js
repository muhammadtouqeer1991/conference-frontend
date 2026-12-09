"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import { getApiError, getCurrentUser } from "@/services/auth";
import { createOrganization, deleteOrganization, getOrganizations, updateOrganization } from "@/services/conferences";

export default function OrganizationsPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState([]);
  const [name, setName] = useState("");
  const [owner, setOwner] = useState({ name: "", email: "", password: "" });
  const [createOwner, setCreateOwner] = useState(true);
  const [domainMode, setDomainMode] = useState("system");
  const [subdomain, setSubdomain] = useState("");
  const [customDomain, setCustomDomain] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", slug: "", status: "active", timezone: "UTC", currency: "USD", domain_mode: "system", subdomain: "", custom_domain: "", domain_status: "pending", owner_name: "", owner_email: "", owner_password: "" });

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then(async (user) => {
        if (!user.roles?.includes("super-admin") && !user.permissions?.includes("organizations.manage")
          && !user.organizations?.some((organization) => organization.permissions?.includes("organizations.manage"))) {
          router.replace("/admin");
          return;
        }

        const response = await getOrganizations();
        if (!active) return;
        setIsAdmin(true);
        setOrganizations(response);
        setIsLoading(false);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) router.replace("/login");
        else {
          setError(getApiError(requestError));
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSaving(true);

    try {
      const organization = await createOrganization({
        name,
        subdomain: subdomain.trim().toLowerCase() || undefined,
        custom_domain: customDomain.trim().toLowerCase() || undefined,
        domain_mode: domainMode,
        ...(createOwner ? {
          owner_name: owner.name,
          owner_email: owner.email,
          owner_password: owner.password,
        } : {}),
      });
      setOrganizations((current) => [...current, organization]);
      setName("");
      setOwner({ name: "", email: "", password: "" });
      setSubdomain("");
      setCustomDomain("");
      setDomainMode("system");
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  function edit(organization) {
    setEditing(organization.id);
    setEditForm({ name: organization.name, slug: organization.slug, status: organization.status, timezone: organization.timezone, currency: organization.currency, domain_mode: organization.domain_mode || "system", subdomain: organization.subdomain || "", custom_domain: organization.custom_domain || "", domain_status: organization.domain_status || "pending", owner_name: organization.owner_name || "", owner_email: organization.owner_email || "", owner_password: "" });
    setError("");
  }

  async function saveEdit(event) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    try {
      const updated = await updateOrganization(editing, editForm);
      setOrganizations((rows) => rows.map((row) => row.id === editing ? updated : row));
      setEditing(null);
    } catch (failure) { setError(getApiError(failure)); }
    finally { setIsSaving(false); }
  }

  async function toggle(organization) {
    const next = organization.status === "active" ? "inactive" : "active";
    if (!window.confirm(`${next === "inactive" ? "Deactivate" : "Reactivate"} ${organization.name}?`)) return;
    setIsSaving(true);
    setError("");
    try {
      const updated = await updateOrganization(organization.id, { ...organization, status: next });
      setOrganizations((rows) => rows.map((row) => row.id === organization.id ? updated : row));
    } catch (failure) { setError(getApiError(failure)); }
    finally { setIsSaving(false); }
  }

  async function remove(organization) {
    if (!window.confirm(`Delete ${organization.name}? This is allowed only when it has no operational history.`)) return;
    setIsSaving(true);
    setError("");
    try {
      await deleteOrganization(organization.id);
      setOrganizations((rows) => rows.filter((row) => row.id !== organization.id));
    } catch (failure) { setError(getApiError(failure)); }
    finally { setIsSaving(false); }
  }

  if (isLoading) {
    return <main className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading event teams...</p></main>;
  }

  if (!isAdmin) return null;

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <Link className="navbar-brand d-flex align-items-center gap-2" href="/admin">
          <span className="brand-mark"><AppIcon name="heart-pulse" /></span>
          <span>MedConf<span className="brand-dot">.</span></span>
        </Link>
        <Link className="btn btn-outline-secondary" href="/admin">Dashboard</Link>
      </header>
      <section className="workspace-content container">
        <span className="eyebrow">PLATFORM ADMINISTRATION</span>
        <h1>Companies & event teams</h1>
        <p className="text-secondary">Create a company and optionally create its first company admin login. Registrations from that company&apos;s events stay visible only inside its assigned team and to Super Admin.</p>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <form className="account-panel d-block" onSubmit={handleSubmit}>
          <fieldset disabled={isSaving}><legend className="h4">Create company account</legend>
            <label className="form-label" htmlFor="organizationName">Company / event team name</label>
            <input id="organizationName" className="form-control mb-3" required maxLength={180} value={name} onChange={(event) => setName(event.target.value)} />
            <fieldset className="company-domain-fields mb-3">
              <legend>Domain configuration</legend>
              <small className="text-secondary d-block mb-2">Assign a system subdomain or a company-owned hostname to this company. Assigned domains route events and users to that company.</small>
              <label className="d-flex gap-2 mb-2"><input type="radio" name="domainMode" checked={domainMode === "system"} onChange={() => setDomainMode("system")} />Use a system subdomain</label>
              {domainMode === "system" && <label className="d-block mb-2">Subdomain<input className="form-control mt-1" maxLength={160} value={subdomain} onChange={(event) => setSubdomain(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder="company-name" /><small className="text-secondary">Example: company-name.{process.env.NEXT_PUBLIC_PARENT_DOMAIN || "app.pakrealestatecrm.com"}</small></label>}
              <label className="d-flex gap-2 mb-2"><input type="radio" name="domainMode" checked={domainMode === "custom"} onChange={() => setDomainMode("custom")} />Use the company&apos;s own subdomain</label>
              {domainMode === "custom" && <label className="d-block mb-2">Company subdomain or hostname<input className="form-control mt-1" maxLength={253} value={customDomain} onChange={(event) => setCustomDomain(event.target.value.toLowerCase())} placeholder="events.company.com" /><small className="text-secondary">Add a CNAME for this hostname to the platform domain, then ask Super Admin to verify it.</small></label>}
            </fieldset>
            <label className="d-flex gap-2 mb-3"><input type="checkbox" checked={createOwner} onChange={(event) => setCreateOwner(event.target.checked)} />Create a company admin login now</label>
            {createOwner && <div className="row g-3 mb-3">
              <div className="col-md-6"><label className="form-label" htmlFor="owner-name">Admin name</label><input id="owner-name" className="form-control" required maxLength={150} value={owner.name} onChange={(event) => setOwner({ ...owner, name: event.target.value })} /></div>
              <div className="col-md-6"><label className="form-label" htmlFor="owner-email">Admin email</label><input id="owner-email" className="form-control" type="email" required maxLength={254} value={owner.email} onChange={(event) => setOwner({ ...owner, email: event.target.value })} /></div>
              <div className="col-md-6"><label className="form-label" htmlFor="owner-password">Temporary password</label><input id="owner-password" className="form-control" type="password" required minLength={8} value={owner.password} onChange={(event) => setOwner({ ...owner, password: event.target.value })} /><small className="text-secondary">Share it privately and require the company admin to change it after first sign-in.</small></div>
            </div>}
            <button className="btn btn-primary" disabled={isSaving}>{isSaving ? "Creating..." : createOwner ? "Create company & admin" : "Create company"}</button>
          </fieldset>
        </form>
        <div className="company-management-list">
          {organizations.map((organization) => (
            <article className="account-panel company-management-row" key={organization.id}>
              <span className="admin-shortcut-icon"><AppIcon name="building" /></span>
              <div className="company-management-details"><strong>{organization.name}</strong><small>{organization.slug} · {organization.timezone} · {organization.currency}</small>{organization.domain_mode === "custom" ? <small>Custom domain: {organization.custom_domain || "Not set"} · {organization.domain_status || "pending"}</small> : <small>Subdomain: {organization.subdomain || organization.slug}.{process.env.NEXT_PUBLIC_PARENT_DOMAIN || "app.pakrealestatecrm.com"}</small>}<span className={`role-tag ${organization.status === "active" ? "status-published" : "status-cancelled"}`}>{organization.status}</span></div>
              <div className="company-management-actions">
                <Link className="btn btn-sm btn-outline-secondary" href={`/admin/conferences?organizationId=${encodeURIComponent(organization.id)}`}>Open company</Link>
                <button className="btn btn-sm btn-outline-secondary" type="button" disabled={isSaving} onClick={() => edit(organization)}>Edit</button>
                <button className="btn btn-sm btn-outline-secondary" type="button" disabled={isSaving} onClick={() => toggle(organization)}>{organization.status === "active" ? "Deactivate" : "Reactivate"}</button>
                <button className="btn btn-sm btn-outline-danger" type="button" disabled={isSaving} onClick={() => remove(organization)}>Delete</button>
              </div>
            </article>
          ))}
        </div>
        {editing && <form className="account-panel d-block mt-4" onSubmit={saveEdit}>
          <h2>Edit company</h2>
          <fieldset disabled={isSaving}><div className="row g-3">
            <div className="col-md-6"><label className="form-label" htmlFor="edit-company-name">Company name</label><input id="edit-company-name" className="form-control" required value={editForm.name} maxLength={180} onChange={(event) => setEditForm({ ...editForm, name: event.target.value })} /></div>
            <div className="col-md-6"><label className="form-label" htmlFor="edit-company-slug">URL slug</label><input id="edit-company-slug" className="form-control" required value={editForm.slug} maxLength={160} onChange={(event) => setEditForm({ ...editForm, slug: event.target.value })} /></div>
            <div className="col-md-4"><label className="form-label" htmlFor="edit-company-status">Status</label><select id="edit-company-status" className="form-select" value={editForm.status} onChange={(event) => setEditForm({ ...editForm, status: event.target.value })}><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
            <div className="col-md-4"><label className="form-label" htmlFor="edit-company-timezone">Timezone</label><input id="edit-company-timezone" className="form-control" required value={editForm.timezone} onChange={(event) => setEditForm({ ...editForm, timezone: event.target.value })} /></div>
            <div className="col-md-4"><label className="form-label" htmlFor="edit-company-currency">Currency</label><input id="edit-company-currency" className="form-control" required minLength={3} maxLength={3} value={editForm.currency} onChange={(event) => setEditForm({ ...editForm, currency: event.target.value.toUpperCase() })} /></div>
            <div className="col-md-12"><fieldset className="company-domain-fields"><legend>Domain configuration</legend><label className="d-flex gap-2 mb-2"><input type="radio" name="editDomainMode" checked={editForm.domain_mode === "system"} onChange={() => setEditForm({ ...editForm, domain_mode: "system", custom_domain: "" })} />System subdomain</label><label className="d-flex gap-2 mb-2"><input type="radio" name="editDomainMode" checked={editForm.domain_mode === "custom"} onChange={() => setEditForm({ ...editForm, domain_mode: "custom" })} />Company-owned domain or subdomain</label></fieldset></div>
            {editForm.domain_mode === "system" ? <div className="col-md-6"><label className="form-label" htmlFor="edit-subdomain">System subdomain</label><input id="edit-subdomain" className="form-control" maxLength={160} value={editForm.subdomain} onChange={(event) => setEditForm({ ...editForm, subdomain: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} /><small className="text-secondary">This becomes companyslug.{process.env.NEXT_PUBLIC_PARENT_DOMAIN || "app.pakrealestatecrm.com"}.</small></div> : <div className="col-md-6"><label className="form-label" htmlFor="edit-custom-domain">Custom hostname</label><input id="edit-custom-domain" className="form-control" maxLength={253} value={editForm.custom_domain} onChange={(event) => setEditForm({ ...editForm, custom_domain: event.target.value.toLowerCase() })} /><label className="form-label mt-2" htmlFor="edit-domain-status">DNS status</label><select id="edit-domain-status" className="form-select" value={editForm.domain_status} onChange={(event) => setEditForm({ ...editForm, domain_status: event.target.value })}><option value="pending">Pending</option><option value="verified">Verified</option><option value="rejected">Rejected</option><option value="inactive">Inactive</option></select><small className="text-secondary">Set to Verified only after the DNS/CNAME configuration is confirmed.</small></div>}
            <div className="col-md-12"><fieldset className="company-domain-fields"><legend>Company admin login</legend><small className="text-secondary d-block mb-2">Leave fields blank to keep the current value. Enter a new password only when changing it.</small><div className="row g-3"><div className="col-md-4"><label className="form-label" htmlFor="edit-owner-name">Admin name</label><input id="edit-owner-name" className="form-control" maxLength={150} value={editForm.owner_name} onChange={(event) => setEditForm({ ...editForm, owner_name: event.target.value })} /></div><div className="col-md-4"><label className="form-label" htmlFor="edit-owner-email">Admin email</label><input id="edit-owner-email" className="form-control" type="email" maxLength={254} value={editForm.owner_email} onChange={(event) => setEditForm({ ...editForm, owner_email: event.target.value })} /></div><div className="col-md-4"><label className="form-label" htmlFor="edit-owner-password">New temporary password</label><input id="edit-owner-password" className="form-control" type="password" minLength={8} value={editForm.owner_password} onChange={(event) => setEditForm({ ...editForm, owner_password: event.target.value })} /></div></div></fieldset></div>
          </div><div className="d-flex gap-2 mt-3"><button className="btn btn-primary">Save company</button><button className="btn btn-outline-secondary" type="button" onClick={() => setEditing(null)}>Cancel</button></div></fieldset>
        </form>}
      </section>
    </main>
  );
}
