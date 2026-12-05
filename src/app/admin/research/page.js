"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import ScientificDocuments from "@/components/ScientificDocuments";
import { getApiError, getCurrentUser } from "@/services/auth";
import { getConferences, getOrganizations } from "@/services/conferences";
import {
  assignAbstractReviewer,
  decideAbstract,
  getAbstractReviewers,
  getConferenceAbstracts,
} from "@/services/research";

const decisionLabels = {
  accepted: "Accept",
  rejected: "Reject",
  revision_requested: "Request revision",
};

function formatStudyType(value) {
  return value?.replaceAll("_", " ") || "Research";
}

export default function ResearchReviewPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState([]);
  const [conferences, setConferences] = useState([]);
  const [reviewers, setReviewers] = useState([]);
  const [organizationId, setOrganizationId] = useState("");
  const [conferenceId, setConferenceId] = useState("");
  const [abstracts, setAbstracts] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [reviewerChoices, setReviewerChoices] = useState({});
  const [decisionNotes, setDecisionNotes] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [savingId, setSavingId] = useState("");

  useEffect(() => {
    let active = true;
    let hasOrganizations = false;

    getCurrentUser()
      .then(() => getOrganizations())
      .then((result) => {
        if (!active) return;
        hasOrganizations = result.length > 0;
        setOrganizations(result);
        setOrganizationId(result[0]?.id || "");
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) router.replace("/login");
        else setError(getApiError(requestError));
      })
      .finally(() => {
        if (active && !hasOrganizations) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!organizationId) return undefined;
    let active = true;

    Promise.all([
      getConferences(organizationId, { per_page: 100 }),
      getAbstractReviewers(organizationId),
    ])
      .then(([conferenceResponse, reviewerList]) => {
        if (!active) return;
        setConferences(conferenceResponse.data);
        setReviewers(reviewerList);
        setConferenceId((current) => conferenceResponse.data.some((item) => item.id === current)
          ? current
          : conferenceResponse.data[0]?.id || "");
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [organizationId]);

  useEffect(() => {
    if (!organizationId || !conferenceId) return undefined;
    let active = true;

    getConferenceAbstracts(organizationId, conferenceId, {
      per_page: 50,
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(submittedSearch ? { search: submittedSearch } : {}),
    })
      .then((response) => {
        if (active) setAbstracts(response.data);
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [organizationId, conferenceId, statusFilter, submittedSearch]);

  async function reload() {
    const response = await getConferenceAbstracts(organizationId, conferenceId, {
      per_page: 50,
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(submittedSearch ? { search: submittedSearch } : {}),
    });
    setAbstracts(response.data);
  }

  async function handleAssign(abstract) {
    const reviewerId = reviewerChoices[abstract.id];
    if (!reviewerId) return;
    setError("");
    setNotice("");
    setSavingId(abstract.id);

    try {
      await assignAbstractReviewer(organizationId, conferenceId, abstract.id, reviewerId);
      setNotice("Reviewer assigned. The abstract is now under review.");
      await reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSavingId("");
    }
  }

  async function handleDecision(abstract, decision) {
    const notes = decisionNotes[abstract.id]?.trim() || "";
    if (decision !== "accepted" && notes.length < 10) {
      setError("Enter at least 10 characters of decision feedback before rejecting or requesting revision.");
      return;
    }

    setError("");
    setNotice("");
    setSavingId(abstract.id);
    try {
      await decideAbstract(organizationId, conferenceId, abstract.id, decision, notes || null);
      setNotice(`Decision recorded: ${decision.replaceAll("_", " ")}.`);
      await reload();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSavingId("");
    }
  }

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
        <header className="research-page-heading">
          <div>
            <span className="eyebrow">Scientific operations</span>
            <h1>Abstracts & peer review</h1>
            <p>Receive conference abstracts, assign qualified reviewers, and record final scientific decisions.</p>
          </div>
          <Link className="btn btn-outline-secondary" href="/admin/publications">Prepare abstract books & proceedings</Link>
        </header>
        <div className="research-event-scope">
            <div>
              <label className="form-label" htmlFor="research-organization">Event team</label>
              <select id="research-organization" className="form-select" value={organizationId} onChange={(event) => {
                if (event.target.value === organizationId) return;
                setIsLoading(true);
                setError("");
                setOrganizationId(event.target.value);
                setConferenceId("");
                setConferences([]);
                setReviewers([]);
                setAbstracts([]);
              }}>
                {organizations.map((organization) => <option value={organization.id} key={organization.id}>{organization.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="research-conference">Event</label>
              <select id="research-conference" className="form-select" value={conferenceId} onChange={(event) => {
                if (event.target.value === conferenceId) return;
                setIsLoading(true);
                setError("");
                setConferenceId(event.target.value);
              }}>
                {conferences.map((conference) => <option value={conference.id} key={conference.id}>{conference.name}</option>)}
              </select>
            </div>
        </div>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {!isLoading && conferenceId && (
          <div className="research-summary" aria-label="Abstract workflow summary">
            <article><span>01</span><div><small>Submitted</small><strong>{abstracts.filter((item) => item.status === "submitted").length}</strong></div></article>
            <article><span>02</span><div><small>Under review</small><strong>{abstracts.filter((item) => item.status === "under_review").length}</strong></div></article>
            <article><span>03</span><div><small>Accepted</small><strong>{abstracts.filter((item) => item.status === "accepted").length}</strong></div></article>
            <article><span>04</span><div><small>Needs action</small><strong>{abstracts.filter((item) => ["revision_requested", "rejected"].includes(item.status)).length}</strong></div></article>
          </div>
        )}

        {organizations.length === 0 && !isLoading ? (
          <div className="account-panel"><div><h2>No organization access</h2><p>Your account does not have a research review workspace.</p></div></div>
        ) : (
          <>
            <form className="research-filter-bar" onSubmit={(event) => {
              event.preventDefault();
              const nextSearch = search.trim();
              if (nextSearch === submittedSearch) return;
              setIsLoading(true);
              setError("");
              setSubmittedSearch(nextSearch);
            }}>
              <label className="visually-hidden" htmlFor="abstract-search">Search abstracts</label>
              <input id="abstract-search" className="form-control" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Title, reference, author, or email" />
              <select className="form-select w-auto" aria-label="Filter abstracts by status" value={statusFilter} onChange={(event) => {
                if (event.target.value === statusFilter) return;
                setIsLoading(true);
                setError("");
                setStatusFilter(event.target.value);
              }}>
                <option value="">All statuses</option>
                <option value="submitted">Submitted</option>
                <option value="under_review">Under review</option>
                <option value="accepted">Accepted</option>
                <option value="revision_requested">Revision requested</option>
                <option value="rejected">Rejected</option>
              </select>
              <button className="btn btn-outline-secondary" type="submit">Search</button>
            </form>

            {reviewers.length === 0 && !isLoading && (
              <div className="alert alert-warning">No eligible reviewers are members of this organization. Add members with the research-review permission before assigning abstracts.</div>
            )}

            {isLoading ? (
              <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading abstracts...</p></div>
            ) : abstracts.length === 0 ? (
              <div className="account-panel d-block research-abstract-card"><span className="eyebrow">Ready for submissions</span><h2>{conferenceId ? "No abstracts match this view" : "Choose an event to begin"}</h2><p>{conferenceId ? "No submissions are available for the selected status or search. Clear the filter or wait for authors to submit abstracts." : "Select an event team and event above. Submitted abstracts and assigned peer reviews will appear here."}</p>{conferenceId && <Link className="btn btn-outline-primary" href={`/admin/conferences`}>Review event setup</Link>}</div>
            ) : (
              <div className="d-grid gap-3">
                {abstracts.map((abstract) => {
                  const completedReviews = abstract.reviews?.filter((review) => review.status === "completed") || [];
                  const assignedReviewerIds = new Set(abstract.reviews?.map((review) => review.reviewer?.id).filter(Boolean));
                  const availableReviewers = reviewers.filter((reviewer) => !assignedReviewerIds.has(reviewer.id));
                  const decided = ["accepted", "rejected", "revision_requested"].includes(abstract.status);

                  return (
                    <article className="account-panel d-block research-abstract-card" key={abstract.id}>
                      <div className="research-abstract-heading">
                        <div>
                          <span className={`role-tag research-status-${abstract.status}`}>{abstract.status.replaceAll("_", " ")}</span>
                          <h2>{abstract.title}</h2>
                          <p className="text-secondary mb-1">{abstract.reference} · {abstract.author?.name} ({abstract.author?.email})</p>
                          <p className="small text-secondary">{formatStudyType(abstract.study_type)} · Presenting author: {abstract.presenting_author} · Submitted {new Date(abstract.submitted_at).toLocaleString()}</p>
                        </div>
                        <div className="d-flex flex-wrap gap-2 align-content-start">
                          {abstract.keywords?.map((keyword) => <span className="role-tag" key={keyword}>{keyword}</span>)}
                        </div>
                      </div>
                      <p className="lh-lg">{abstract.abstract_text}</p>
                      <ScientificDocuments documents={abstract.documents || []} label="Research paper" />

                      <div className="border-top pt-3">
                        <h3 className="h6">Reviewers and feedback</h3>
                        {abstract.reviews?.length > 0 ? (
                          <div className="d-grid gap-2 mb-3">
                            {abstract.reviews.map((review) => (
                              <div className="workspace-note mt-0" key={review.id}>
                                <AppIcon name="user-doctor" />
                                <span><strong>{review.reviewer?.name || "Reviewer"}</strong> · {review.status}{review.score ? ` · score ${review.score}/5` : ""}{review.author_comments ? ` — ${review.author_comments}` : ""}{review.confidential_comments ? ` · Committee: ${review.confidential_comments}` : ""}</span>
                              </div>
                            ))}
                          </div>
                        ) : <p className="small text-secondary">No reviewers assigned yet.</p>}

                        {!decided && (
                          <div className="row g-2 align-items-end">
                            <div className="col-md-8">
                              <label className="form-label" htmlFor={`reviewer-${abstract.id}`}>Assign reviewer</label>
                              <select id={`reviewer-${abstract.id}`} className="form-select" value={reviewerChoices[abstract.id] || ""} onChange={(event) => setReviewerChoices((current) => ({ ...current, [abstract.id]: event.target.value }))} disabled={availableReviewers.length === 0}>
                                <option value="">Select an eligible organization member</option>
                                {availableReviewers.map((reviewer) => <option value={reviewer.id} key={reviewer.id}>{reviewer.name} · {reviewer.email}</option>)}
                              </select>
                            </div>
                            <div className="col-md-4">
                              <button className="btn btn-outline-secondary w-100" type="button" disabled={!reviewerChoices[abstract.id] || savingId === abstract.id} onClick={() => handleAssign(abstract)}>
                                Assign reviewer
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {abstract.decision_notes && <p className="border-top pt-3 mt-3 mb-0"><strong>Decision feedback:</strong> {abstract.decision_notes}</p>}
                      {!decided && completedReviews.length > 0 && (
                        <div className="border-top pt-3 mt-3">
                          <label className="form-label" htmlFor={`decision-notes-${abstract.id}`}>Decision notes (required for rejection or revision)</label>
                          <textarea id={`decision-notes-${abstract.id}`} className="form-control mb-2" rows={2} maxLength={5000} value={decisionNotes[abstract.id] || ""} onChange={(event) => setDecisionNotes((current) => ({ ...current, [abstract.id]: event.target.value }))} />
                          <div className="d-flex flex-wrap gap-2">
                            {Object.entries(decisionLabels).map(([decision, label]) => (
                              <button className={`btn btn-sm ${decision === "accepted" ? "btn-primary" : "btn-outline-secondary"}`} type="button" key={decision} disabled={savingId === abstract.id} onClick={() => handleDecision(abstract, decision)}>
                                {savingId === abstract.id ? "Saving..." : label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
