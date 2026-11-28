"use client";

import { allocationTiers } from "@/services/exhibition-input";

export default function ExhibitionFloorMap({ plan, selected = "", onSelect }) {
  if (!plan) return null;
  const fontSize = Math.max(12, Math.min(plan.width_cm, plan.height_cm) / 35);
  return <section aria-label={`Floor map: ${plan.name}`}>
    <h2 className="h4">{plan.name}</h2><p>{plan.location} · {plan.width_cm / 100} × {plan.height_cm / 100} metres</p>
    <p className="small">Total floor: {plan.floor_area_m2} m² · Mapped booths: {plan.mapped_area_m2} m² · Allocated: {plan.allocated_area_m2} m² ({plan.allocated_percent}%). Pending requests do not reserve space.</p>
    <svg className="w-100 border rounded" style={{ maxHeight: 460, background: "var(--bs-light)" }} viewBox={`0 0 ${plan.width_cm} ${plan.height_cm}`} role="img" aria-label={`${plan.name}: physical booth layout in centimetres`}>
      <title>{plan.name} exhibition layout</title>
      {plan.booths.map((booth) => <g key={booth.id} role={onSelect ? "button" : undefined} tabIndex={onSelect ? 0 : undefined}
        aria-label={`Booth ${booth.number}, ${booth.availability}, ${booth.width_cm / 100} by ${booth.height_cm / 100} metres`}
        onClick={onSelect ? () => onSelect(booth) : undefined} onKeyDown={onSelect ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(booth); } } : undefined}
        style={{ cursor: onSelect ? "pointer" : "default" }}>
        <title>{booth.number}: {booth.availability}, minimum {allocationTiers[booth.minimum_tier]}</title>
        <rect x={booth.x_cm} y={booth.y_cm} width={booth.width_cm} height={booth.height_cm}
          fill={selected === booth.id ? "var(--bs-primary-bg-subtle)" : booth.availability === "available" ? "var(--bs-white)" : "var(--bs-secondary-bg)"}
          stroke="var(--bs-body-color)" strokeWidth={Math.max(2, fontSize / 10)} strokeDasharray={booth.availability === "unavailable" ? "8 5" : undefined} />
        <text x={booth.x_cm + booth.width_cm / 2} y={booth.y_cm + booth.height_cm / 2} textAnchor="middle" dominantBaseline="middle" fill="var(--bs-body-color)" fontSize={Math.min(fontSize, booth.width_cm / Math.max(booth.number.length, 5))}>{booth.number}</text>
      </g>)}
    </svg>
    <p className="small mt-2">White: available · Grey: allocated/unavailable · Blue: selected. Top-left is (0,0). Lower location-priority numbers identify preferred positions, not an automatic relocation rule.</p>
    {!plan.booths.length && <p>No physical booths have been mapped yet.</p>}
  </section>;
}
