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
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", slug: "", status: "active", timezone: "UTC", currency: "USD" });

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
        ...(createOwner ? {
          owner_name: owner.name,
          owner_email: owner.email,
          owner_password: owner.password,
        } : {}),
      });
      setOrganizations((current) => [...current, organization]);
      setName("");
      setOwner({ name: "", email: "", password: "" });
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  function edit(organization) {
    setEditing(organization.id);
    setEditForm({ name: organization.name, slug: organization.slug, status: organization.status, timezone: organization.timezone, currency: organization.currency });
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
              <div className="company-management-details"><strong>{organization.name}</strong><small>{organization.slug} · {organization.timezone} · {organization.currency}</small><span className={`role-tag ${organization.status === "active" ? "status-published" : "status-cancelled"}`}>{organization.status}</span></div>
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
          </div><div className="d-flex gap-2 mt-3"><button className="btn btn-primary">Save company</button><button className="btn btn-outline-secondary" type="button" onClick={() => setEditing(null)}>Cancel</button></div></fieldset>
        </form>}
      </section>
    </main>
  );
}
