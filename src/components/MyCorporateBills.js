"use client";

import { useEffect, useState } from "react";
import CorporateBillDetails from "@/components/CorporateBillDetails";
import { getAllRecords } from "@/services/admin-events";
import { getApiError } from "@/services/auth";

export default function MyCorporateBills({ revision }) {
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getAllRecords("/corporate-invoices/mine").then((rows) => { if (active) setBills(rows); })
      .catch((failure) => { if (active) setError(getApiError(failure)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);
  return <section className="mt-4"><h2>Company bills I coordinate</h2>
    <p>The organizing finance team issues these bills after delegate approval. You can review totals and recorded receipts here, but cannot mark payments verified. Linked invoices must not be paid separately.</p>
    {error && <p role="alert">{error}</p>}
    {loading ? <p role="status">Loading company bills...</p> : bills.map((bill) => <article className="account-panel d-block mb-3" key={bill.id}><CorporateBillDetails bill={bill} /></article>)}
    {!loading && !error && !bills.length && <p>No company bills issued for your groups yet.</p>}
  </section>;
}
