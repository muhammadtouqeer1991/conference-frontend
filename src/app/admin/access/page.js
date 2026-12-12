"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getApiError, getCurrentUser } from "@/services/auth";
import { getAccessOptions, getAccessUsers, saveAccessRole, saveUserAccess } from "@/services/access";
import { api } from "@/services/api";
import { getOrganizations } from "@/services/conferences";

const emptyRole = { name: "", description: "", permission_ids: [] };
const permissionNames = {
  "dashboard.view": "View dashboard", "organizations.manage": "Create event teams",
  "conferences.view": "Open event workspaces (required for event tools)", "conferences.manage": "Manage events, venues, categories and schedule",
  "registrations.view": "View registrations and invoices", "registrations.approve": "Approve registrations", "registrations.reject": "Reject registrations",
  "payments.view": "View payment totals", "attendance.scan": "Scan entry passes", "research.review": "Review research",
  "certificates.manage": "Issue and revoke certificates", "sponsors.manage": "Manage sponsors", "hotels.manage": "Manage hotel bookings",
  "stalls.manage": "Manage exhibition booths", "staff.manage": "Assign and revoke staff duties", "reports.view": "View event reports",
  "profile.manage": "Manage own profile", "communications.manage": "Send event updates and emergency broadcasts",
};

export default function AccessPage() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [options, setOptions] = useState({ roles: [], permissions: [], organizations: [] });
  const [users, setUsers] = useState(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [roleId, setRoleId] = useState("");
  const [role, setRole] = useState(emptyRole);
  const [selected, setSelected] = useState(null);
  const [roleIds, setRoleIds] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [superAdmin, setSuperAdmin] = useState(false);
  const [companyUsers, setCompanyUsers] = useState([]);
  const [companyOrganization, setCompanyOrganization] = useState(null);
  useEffect(() => {
    let active = true;
    getCurrentUser().then(async (user) => {
      const isSuperAdmin = user.roles.includes("super-admin");
      setSuperAdmin(isSuperAdmin);
      if (isSuperAdmin) {
        const result = await getAccessOptions();
        if (active) { setAllowed(true); setOptions(result); }
      } else {
        const organizations = await getOrganizations();
        const organization = organizations.find((item) =>
          item.status === "active"
          && user.organizations?.some((membership) => membership.id === item.id && membership.role === "conference-organizer")
        ) || organizations[0];
        if (!organization) throw new Error("No active company is assigned to this account.");
        const response = await api.get(`/organizations/${encodeURIComponent(organization.id)}/users`);
        if (active) { setAllowed(true); setCompanyOrganization(organization); setCompanyUsers(response.data.data); }
      }
    }).catch((requestError) => {
      if (!active) return;
      if (requestError.response?.status === 401) router.replace("/login");
      else setError(getApiError(requestError));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [router, attempt]);
  useEffect(() => {
    if (!allowed || !superAdmin) return;
    let active = true;
    getAccessUsers(query, page).then((result) => { if (active) setUsers(result); })
      .catch((requestError) => { if (active) setError(getApiError(requestError)); });
    return () => { active = false; };
  }, [allowed, query, page, attempt]);
  function chooseRole(id) {
    const item = options.roles.find((entry) => entry.id === id);
    setRoleId(id);
    setRole(item ? { name: item.name, description: item.description || "", permission_ids: item.permissions.map((permission) => permission.id) } : emptyRole);
    setError(""); setNotice("");
  }
  async function handleRoleSave(event) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      await saveAccessRole(roleId, { ...role, permission_ids: role.permission_ids.filter((id) => options.permissions.some((permission) => permission.id === id)) });
      setOptions(await getAccessOptions()); setRoleId(""); setRole(emptyRole);
      setNotice("Role saved. Changes apply to every user assigned this role.");
    } catch (requestError) { setError(getApiError(requestError)); }
    finally { setSaving(false); }
  }
  function chooseUser(user) {
    setSelected(user); setRoleIds(user.roles.map((item) => item.id));
    setMemberships(user.organizations.map((item) => ({ organization_id: item.id, role_id: item.pivot.role_id })));
    setError(""); setNotice("");
  }
  async function handleUserSave(event) {
    event.preventDefault();
    if (!window.confirm(`Save access changes for ${selected.name}? Global role permissions apply across every team this user can access.`)) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await saveUserAccess(selected.id, { role_ids: roleIds, memberships });
      setUsers(await getAccessUsers(query, page)); setSelected(null);
      setNotice("User access saved. Other open dashboards may need a refresh to show updated menus.");
      setAttempt((current) => current + 1);
    } catch (requestError) { setError(getApiError(requestError)); }
    finally { setSaving(false); }
  }
  async function removeCompanyUser(companyUser) {
    if (!window.confirm(`Remove ${companyUser.name} from ${companyOrganization?.name}? This removes their company access, not their global account.`)) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await api.delete(`/organizations/${encodeURIComponent(companyOrganization.id)}/users/${encodeURIComponent(companyUser.id)}`);
      setCompanyUsers((current) => current.filter((entry) => entry.id !== companyUser.id));
      setNotice("User removed from this company. Their global account remains active.");
    } catch (requestError) { setError(getApiError(requestError)); }
    finally { setSaving(false); }
  }
  const lockedRole = options.roles.find((item) => item.id === roleId)?.slug === "super-admin";
  return <main className="workspace-page"><section className="workspace-content container">
    <span className="eyebrow">{superAdmin ? "SUPER ADMIN ONLY" : "COMPANY ACCESS"}</span><h1>{superAdmin ? "Roles & permissions" : "Company users"}</h1>
    <p className="text-secondary">{superAdmin ? "Create roles, choose their permissions, then assign users to roles and event teams." : "Review users with access to this company and remove access when necessary."}</p>
    {error && <div className="alert alert-danger" role="alert">{error}<button className="btn btn-sm btn-outline-secondary ms-2" onClick={() => setAttempt((current) => current + 1)}>Reload access data</button></div>}
    {notice && <div className="alert alert-success" role="status">{notice}</div>}
    {loading ? <p role="status">Loading access settings...</p> : allowed && (!superAdmin ? (
      <section className="account-panel d-block mb-4">
        <h2>{companyOrganization?.name}</h2>
        <p className="text-secondary">Only users with membership in this company are listed. Removing access does not delete their global account or registrations in another company.</p>
        {companyUsers.length === 0 ? <p className="mb-0">No users are assigned to this company.</p> : <div className="table-responsive"><table className="table"><thead><tr><th>User</th><th>Email</th><th>Company role</th><th>Action</th></tr></thead><tbody>{companyUsers.map((companyUser) => <tr key={companyUser.id}><td><strong>{companyUser.name}</strong></td><td>{companyUser.email}</td><td>{companyUser.membership_role || "Company member"}</td><td><button className="btn btn-sm btn-outline-danger" disabled={saving} onClick={() => removeCompanyUser(companyUser)}>Remove access</button></td></tr>)}</tbody></table></div>}
      </section>
    ) : <>
      <section className="account-panel d-block mb-4">
        <h2>1. Set up roles</h2><p className="text-secondary">A role is a reusable set of permissions. Editing one affects all users with that role. Super Admin always has full access.</p>
        <label className="form-label" htmlFor="access-role">Choose a role to edit, or create a new one</label>
        <select id="access-role" className="form-select mb-3" disabled={saving} value={roleId} onChange={(event) => chooseRole(event.target.value)}><option value="">Create custom role</option>{options.roles.map((item) => <option key={item.id} value={item.id}>{item.name}{item.is_system ? " (built-in)" : ""}</option>)}</select>
        {lockedRole ? <p className="form-flow-note">Super Admin is protected. Assign it only as a global user role. The last Super Admin cannot be removed.</p> : <form onSubmit={handleRoleSave}>
          <fieldset disabled={saving}><legend className="visually-hidden">Role details and permissions</legend>
            <div className="row g-3 mb-3"><div className="col-md-5"><label className="form-label" htmlFor="access-role-name">Role name</label><input id="access-role-name" className="form-control" required maxLength={100} value={role.name} onChange={(event) => setRole({ ...role, name: event.target.value })} placeholder="e.g. Registration Manager" /></div><div className="col-md-7"><label className="form-label" htmlFor="access-role-description">Description (optional)</label><input id="access-role-description" className="form-control" maxLength={1000} value={role.description} onChange={(event) => setRole({ ...role, description: event.target.value })} /></div></div>
            <p className="form-flow-note mb-3">Event tools also require Open event workspaces. Reports require both View event reports and View payment totals. Reviewer assignment requires team membership. Personal actions remain governed by their existing ownership and workflow rules.</p>
            <div className="row g-2">{options.permissions.map((permission) => <div className="col-md-6" key={permission.id}><label className="speaker-choice"><input type="checkbox" className="form-check-input" checked={role.permission_ids.includes(permission.id)} onChange={(event) => setRole({ ...role, permission_ids: event.target.checked ? [...role.permission_ids, permission.id] : role.permission_ids.filter((id) => id !== permission.id) })} />{permissionNames[permission.slug] || permission.name}</label></div>)}</div>
            <button className="btn btn-primary mt-3">{saving ? "Saving..." : roleId ? "Save role changes" : "Create role"}</button>
          </fieldset>
        </form>}
      </section>
      <section className="account-panel d-block mb-4"><h2>2. Find a user</h2>
        <form className="d-flex gap-2 mb-3" onSubmit={(event) => { event.preventDefault(); setQuery(search.trim()); setPage(1); setError(""); }}><label className="visually-hidden" htmlFor="access-search">Search users</label><input id="access-search" className="form-control" placeholder="Name or email" value={search} onChange={(event) => setSearch(event.target.value)} /><button className="btn btn-outline-secondary">Search</button></form>
        {!users ? <p>Loading users...</p> : <><div className="table-responsive"><table className="table"><thead><tr><th>User</th><th>Global roles</th><th>Event teams</th><th>Action</th></tr></thead><tbody>{users.data.map((user) => <tr key={user.id}><td><strong>{user.name}</strong><small className="text-secondary">{user.email}</small></td><td>{user.roles.map((item) => item.name).join(", ") || "None"}</td><td>{user.organizations.map((item) => item.name).join(", ") || "None"}</td><td><button className="btn btn-sm btn-outline-primary" disabled={saving} onClick={() => chooseUser(user)}>Manage access</button></td></tr>)}</tbody></table></div>{users.data.length === 0 && <p>No matching users.</p>}<div className="d-flex justify-content-between gap-2"><span>Page {users.current_page} of {users.last_page}</span><div className="d-flex gap-2"><button className="btn btn-outline-secondary" disabled={page <= 1 || saving} onClick={() => setPage(page - 1)}>Previous</button><button className="btn btn-outline-secondary" disabled={page >= users.last_page || saving} onClick={() => setPage(page + 1)}>Next</button></div></div></>}
      </section>
      {selected && <form className="account-panel d-block" onSubmit={handleUserSave}><h2>3. Manage access: {selected.name}</h2><p>{selected.email}</p>
        <fieldset disabled={saving}><legend className="visually-hidden">User roles and team membership</legend>
          <h3>Global roles</h3><p className="form-flow-note mb-3">Global permissions apply across all teams this user can access. Non-admin users still need membership to open an event team. For limited access, use a team role instead.</p>
          <div className="row g-2">{options.roles.map((item) => <div className="col-md-6" key={item.id}><label className="speaker-choice"><input className="form-check-input" type="checkbox" checked={roleIds.includes(item.id)} onChange={(event) => setRoleIds(event.target.checked ? [...roleIds, item.id] : roleIds.filter((id) => id !== item.id))} />{item.name}</label></div>)}</div>
          <h3 className="mt-4">Event-team access</h3><p className="text-secondary">One role per team. Select No access to remove membership. Revoke active staff duties first before changing staff membership.</p>
          {options.organizations.map((organization) => <div key={organization.id} className="row g-2 align-items-center mb-3"><div className="col-md-6"><label className="form-label" htmlFor={`team-access-${organization.id}`}>{organization.name}{organization.status !== "active" ? " (inactive)" : ""}</label></div><div className="col-md-6"><select id={`team-access-${organization.id}`} className="form-select" value={memberships.find((item) => item.organization_id === organization.id)?.role_id || ""} onChange={(event) => setMemberships([...memberships.filter((item) => item.organization_id !== organization.id), ...(event.target.value ? [{ organization_id: organization.id, role_id: event.target.value }] : [])])}><option value="">No access</option>{options.roles.filter((item) => item.slug !== "super-admin").map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div></div>)}
          <div className="d-flex gap-2"><button className="btn btn-primary">{saving ? "Saving..." : "Save user access"}</button><button className="btn btn-outline-secondary" type="button" onClick={() => setSelected(null)}>Cancel</button></div>
        </fieldset>
      </form>}
    </>)}
  </section></main>;
}
