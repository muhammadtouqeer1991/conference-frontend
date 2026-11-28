"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import EventDashboardShell from "@/components/EventDashboardShell";
import ScientificDocuments from "@/components/ScientificDocuments";
import AbstractPublicationConsent from "@/components/AbstractPublicationConsent";
import { getApiError, getCurrentUser } from "@/services/auth";
import {
  getMyAbstractReviewAssignments,
  getMyAbstracts,
  submitAbstractReview,
} from "@/services/research";

const initialReview = {
  score: "3",
  author_comments: "",
  confidential_comments: "",
};

function formatStudyType(value) {
  return value?.replaceAll("_", " ") || "Research";
}

export default function MyResearchPage() {
  const router = useRouter();
  const [abstracts, setAbstracts] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [reviewForms, setReviewForms] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [savingId, setSavingId] = useState("");

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then(() => Promise.all([getMyAbstracts(), getMyAbstractReviewAssignments()]))
      .then(([abstractResponse, assignmentResponse]) => {
        if (!active) return;
        setAbstracts(abstractResponse.data);
        setAssignments(assignmentResponse.data);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) router.replace("/login");
        else setError(getApiError(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  function getReviewForm(reviewId) {
    return reviewForms[reviewId] || initialReview;
  }

  function updateReviewForm(reviewId, changes) {
    setReviewForms((current) => ({
      ...current,
      [reviewId]: { ...getReviewForm(reviewId), ...changes },
    }));
  }

  async function handleSubmitReview(event, assignment) {
    event.preventDefault();
    const form = getReviewForm(assignment.id);
    setError("");
    setNotice("");
    setSavingId(assignment.id);

    try {
      const completed = await submitAbstractReview(assignment.id, {
        ...form,
        score: Number(form.score),
        confidential_comments: form.confidential_comments.trim() || null,
      });
      setAssignments((current) => current.map((item) => item.id === completed.id ? {
        ...item,
        status: completed.status,
        score: completed.score,
        author_comments: completed.author_comments,
        submitted_at: completed.submitted_at,
      } : item));
      setNotice("Review submitted. Confidential comments are only visible to the event review team.");
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSavingId("");
    }
  }

  return (
    <EventDashboardShell personal>
      <section className="workspace-content personal-tool-content">
        <span className="eyebrow">SCIENTIFIC PROGRAM</span>
        <h1>My research</h1>
        <p className="text-secondary">Track your abstracts and complete reviews assigned to you.</p>
        <p><Link href="/conferences">Browse conferences</Link></p>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}

        {isLoading ? (
          <div className="dashboard-loading"><span className="spinner-border text-primary" role="status" /><p>Loading research workspace...</p></div>
        ) : (
          <>
            <section className="mb-5">
              <h2 className="h5 mb-3">My abstract submissions</h2>
              {abstracts.length === 0 ? (
                <div className="account-panel">
                  <div className="admin-shortcut-icon"><AppIcon name="calendar-days" /></div>
                  <div><h2>No abstracts submitted yet</h2><p>Open a published conference to submit your research.</p><Link className="btn btn-primary" href="/conferences">Browse conferences</Link></div>
                </div>
              ) : (
                <div className="d-grid gap-3">
                  {abstracts.map((abstract) => (
                    <article className="account-panel d-block" key={abstract.id}>
                      <div className="d-flex flex-wrap justify-content-between gap-2">
                        <div>
                          <span className={`role-tag status-${abstract.status === "accepted" ? "published" : abstract.status === "rejected" ? "cancelled" : "draft"}`}>{formatStudyType(abstract.study_type)} · {abstract.status.replaceAll("_", " ")}</span>
                          <h2 className="mt-2">{abstract.title}</h2>
                          <p className="text-secondary mb-1">{abstract.conference?.name} · {abstract.reference}</p>
                          <p className="small text-secondary mb-0">Submitted {abstract.submitted_at ? new Date(abstract.submitted_at).toLocaleString() : "—"}</p>
                        </div>
                      </div>
                      <p className="mt-3 mb-2">{abstract.abstract_text}</p>
                      <AbstractPublicationConsent abstract={abstract} onUpdated={(updated) => setAbstracts((current) => current.map((item) => item.id === abstract.id ? { ...item, ...updated } : item))} />
                      <ScientificDocuments documents={abstract.documents || []} label="Research paper"
                        uploadPath={abstract.paper_upload_open ? `/abstract-submissions/${encodeURIComponent(abstract.id)}/paper` : undefined}
                        lockedReason="Upload a full paper before event start and before reviewers are assigned. Papers are locked once review begins; earlier versions stay available."
                        onUploaded={(document) => setAbstracts((current) => current.map((item) => item.id === abstract.id ? { ...item, documents: [document, ...(item.documents || [])] } : item))} />
                      <div className="d-flex flex-wrap gap-2">
                        {abstract.keywords?.map((keyword) => <span className="role-tag" key={keyword}>{keyword}</span>)}
                      </div>
                      {abstract.decision_notes && <p className="border-top pt-3 mt-3 mb-0"><strong>Committee decision:</strong> {abstract.decision_notes}</p>}
                      {abstract.reviews?.filter((review) => review.author_comments).map((review) => (
                        <div className="border-top pt-3 mt-3" key={review.id}>
                          <strong>Scientific feedback · score {review.score}/5</strong>
                          <p className="mb-0 mt-1">{review.author_comments}</p>
                        </div>
                      ))}
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="h5 mb-3">Reviews assigned to me</h2>
              {assignments.length === 0 ? (
                <div className="account-panel"><div><h2>No review assignments</h2><p>When an event committee assigns you an abstract, it will appear here.</p></div></div>
              ) : (
                <div className="d-grid gap-3">
                  {assignments.map((assignment) => {
                    const submission = assignment.submission;
                    return (
                      <article className="account-panel d-block" key={assignment.id}>
                        <div className="d-flex flex-wrap justify-content-between gap-2">
                          <div>
                            <span className="role-tag">{assignment.status}</span>
                            <h2 className="mt-2">{submission?.title}</h2>
                            <p className="text-secondary">{submission?.conference?.name} · {submission?.reference} · {formatStudyType(submission?.study_type)}</p>
                          </div>
                          {assignment.score && <strong>Score: {assignment.score}/5</strong>}
                        </div>
                        <p className="mb-2"><strong>Abstract</strong></p>
                        <p className="lh-lg">{submission?.abstract_text}</p>
                        <ScientificDocuments documents={submission?.documents || []} label="Research paper" />
                        <div className="d-flex flex-wrap gap-2 mb-3">
                          {submission?.keywords?.map((keyword) => <span className="role-tag" key={keyword}>{keyword}</span>)}
                        </div>
                        {assignment.status === "assigned" ? (
                          <form onSubmit={(event) => handleSubmitReview(event, assignment)}>
                            <div className="row g-3">
                              <div className="col-md-3">
                                <label className="form-label" htmlFor={`review-score-${assignment.id}`}>Scientific score</label>
                                <select id={`review-score-${assignment.id}`} className="form-select" value={getReviewForm(assignment.id).score} onChange={(event) => updateReviewForm(assignment.id, { score: event.target.value })}>
                                  <option value="1">1 · Weak</option>
                                  <option value="2">2 · Below average</option>
                                  <option value="3">3 · Average</option>
                                  <option value="4">4 · Strong</option>
                                  <option value="5">5 · Excellent</option>
                                </select>
                              </div>
                              <div className="col-12">
                                <label className="form-label" htmlFor={`review-author-comments-${assignment.id}`}>Feedback for the author</label>
                                <textarea id={`review-author-comments-${assignment.id}`} className="form-control" rows={3} minLength={20} maxLength={5000} required value={getReviewForm(assignment.id).author_comments} onChange={(event) => updateReviewForm(assignment.id, { author_comments: event.target.value })} />
                              </div>
                              <div className="col-12">
                                <label className="form-label" htmlFor={`review-confidential-${assignment.id}`}>Confidential comments to committee</label>
                                <textarea id={`review-confidential-${assignment.id}`} className="form-control" rows={2} maxLength={5000} value={getReviewForm(assignment.id).confidential_comments} onChange={(event) => updateReviewForm(assignment.id, { confidential_comments: event.target.value })} />
                              </div>
                            </div>
                            <button className="btn btn-primary mt-3" type="submit" disabled={savingId === assignment.id}>
                              {savingId === assignment.id ? "Submitting review..." : "Submit review"}
                            </button>
                          </form>
                        ) : (
                          <div className="workspace-note mt-0">
                            <AppIcon name="circle-info" />
                            <span>Your review was submitted {assignment.submitted_at ? new Date(assignment.submitted_at).toLocaleString() : ""}. It cannot be edited.</span>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </section>
    </EventDashboardShell>
  );
}
