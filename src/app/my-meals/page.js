"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import EventDashboardShell from "@/components/EventDashboardShell";
import { getAllRecords } from "@/services/admin-events";
import { getApiError, getCurrentUser } from "@/services/auth";
import { mealTime, mealTypes } from "@/services/catering-input";

export default function MyMealsPage() {
  const router = useRouter();
  const [meals, setMeals] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getCurrentUser().then(() => getAllRecords("/meals/mine")).then((rows) => { if (active) { setMeals(rows); setLoaded(true); } })
      .catch((failure) => {
        if (!active) return;
        if (failure.response?.status === 401) router.replace("/login");
        else setError(getApiError(failure));
      });
    return () => { active = false; };
  }, [router]);
  return <EventDashboardShell personal><section className="workspace-content personal-tool-content">
    <h1>My meal entitlements & history</h1><p className="text-secondary">Each meal has its own QR code. Show the QR for the exact meal at the catering counter; it cannot be used for another meal. Category meals require an eligible delegate category; faculty dinners require current approved speaker or accepted faculty eligibility. Approval, payment clearance, an active pass and gate check-in are also required. Every meal can be used only once during its serving window.</p>
    {error ? <p role="alert" className="alert alert-danger">{error}</p> : !loaded ? <p role="status">Loading your meals...</p> : !meals.length ? <p>No eligible meals or redeemed meal history yet. Ask your event team about your category&apos;s catering benefits.</p> : <div className="d-grid gap-3">{meals.map((meal) => {
      const details = meal.display_snapshot || { meal_name: meal.name, meal_type: meal.meal_type, location: meal.location,
        conference_name: meal.conference_name, starts_at: meal.starts_at, ends_at: meal.ends_at, timezone: meal.timezone, sponsor_name: meal.sponsor_name };
      return <article className="account-panel meal-qr-card" key={meal.id}><div className="meal-qr-details"><span className="role-tag">{meal.redeemed_at ? "Already used" : "Eligible - serving window applies"}</span><h2 className="h4 mt-2">{details.meal_name}</h2><p>{details.conference_name} / {mealTypes[details.meal_type] || details.meal_type?.replaceAll("_", " ")} / {details.location}</p>{details.sponsor_name && <p>Sponsor: {details.sponsor_name}</p>}<p>{mealTime(details.starts_at, details.timezone)} - {mealTime(details.ends_at, details.timezone)} ({details.timezone})</p>{meal.redeemed_at ? <p>Redeemed {mealTime(meal.redeemed_at, details.timezone)}. This entitlement cannot be reused.</p> : <p><strong>Show this meal-specific QR only at the matching counter.</strong> Your main entry pass remains separate.</p>}</div>{!meal.redeemed_at && meal.qr_token && <div className="pass-qr meal-qr" aria-label={`${details.meal_name} QR code`}><QRCodeSVG value={meal.qr_token} size={180} level="M" marginSize={3} /><span>{details.meal_name}</span></div>}</article>;
    })}</div>}
  </section></EventDashboardShell>;
}
