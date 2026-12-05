"use client";

import { usePathname } from "next/navigation";
import AdminWorkspaceSidebar from "@/components/AdminWorkspaceSidebar";
import EventDashboardShell from "@/components/EventDashboardShell";
import "./admin-ui.css";

const guides = {
  "/admin/floor-plans": ["Allocate exhibition space", "Create a floor in centimetres and map non-overlapping physical booths against existing stall options.", "Approved exhibitors request matching booths; Premium, Platinum, Gold, Silver, then Exhibitor priority applies before request time. Exceptions require an audited reason.", "Approve one company per physical booth, record setup status, or release with a reason. No extra charge/payment/pass is created; pending requests hold no space."],
  "/admin/access-areas": ["Control area access", "Configure live-event windows, capacity and category OR active pass-type rules; attendee allow/block overrides take precedence.", "Assign only team members with View areas and Scan areas permissions. Super Admin can scan all areas; other operators scan assigned areas only.", "Main gate entry, approval and saved payment clearance are required. Scan exit to release occupancy; re-entry is allowed. Area visits are separate from sessions, certificates and CME credits."],
  "/admin/onsite-registration": ["Register at the live-event desk", "Ask the attendee to sign in and generate their own one-time counter code.", "Verify their presence, record explicit consent and submit with dedicated onsite permissions.", "Approve separately; independently verified payment follows the saved policy. Print the badge only after clearance and never collect a linked company invoice separately."],
  "/admin/catering": ["Manage day-wise catering", "Create separate breakfast, tea, lunch, dinner, gala or musical-night windows and select eligible delegate categories.", "Super Admin grants View catering plus Manage catering or Redeem meals to appropriate team roles. General gate staff do not automatically gain catering access.", "After gate entry, scan the attendee's QR for the exact selected meal. Each QR is meal-specific and can be consumed once; used rules lock, but counters can be closed. Reports permission reveals redemption history."],
  "/admin/certificate-templates": ["Design certificates and configure credits", "Create a plain-text template with heading, issuer and signatory; inspect the live preview.", "Verify accreditation, then set each session's credit points and required attendance percentage before entry begins.", "Entry plus exit determines completed attendance; certificates sum earned session credits. Existing awards never change; MedConf does not verify accreditation."],
  "/admin/role-certificates": ["Issue speaker, faculty and sponsor certificates", "Choose an approved speaker with a published session, an accepted chair/moderator duty, or an approved sponsor with a verified paid invoice.", "Issue after the event ends. Email the account owner only after confirming the send; log/array mailers are not delivery.", "Revocation retains verification history. Sponsor certificates also require Manage sponsors permission; SMTP/provider settings are separate."],
  "/admin/speaker-applications": ["Review speaker proposals", "Approve or reject an application before the event starts; another manager must review your own proposal.", "Approval grants the applicant the separate speaker role and creates an event speaker profile. Assign the profile to sessions in Event schedule.", "Approved applicants upload private PDF presentations for assigned sessions before those sessions start. This access does not grant company-admin tools, payments, entry passes or credits."],
  "/admin/tracks": ["Organize scientific subjects", "Add a track for a medical field, then topics within it.", "Choose the track and topic from the Event schedule session form.", "Inactive tracks/topics remain on existing sessions. Only active items can be newly assigned; classification does not change access or credits."],
  "/admin/registration-groups": ["Review institution registrations", "Choose the event and inspect each group's invitation and application status.", "Open the group's applications to approve or reject attendees with the appropriate permissions.", "Invitations are not applications. Each attendee must accept and provide their own consent first."],
  "/admin/gates": ["Set up event entrances", "Add each entrance with a clear name and location.", "Keep gates open for scanning, or close them to stop new entries and staff assignments.", "Used gate names cannot be changed, so attendance and revoked staff history remain consistent."],
  "/admin/session-attendance": ["Record session entry", "Select a session or open your assigned session from My event duties.", "Attendees must have valid pass clearance and conference gate check-in first.", "Scan within the session time. Repeated entry and a full hall are blocked."],
  "/admin/staff-attendance": ["Record staff duty attendance", "Choose the live event and an actively assigned staff member.", "Record arrival, then departure when their work is finished.", "Staff attendance is separate from attendee QR entry and session attendance."],
  "/admin/requests": ["Plan the client's event", "Review the client's requirements, preferred dates and optional budget.", "Send an itemized quotation and wait for the client's explicit acceptance.", "Create a private draft from the accepted quote. Client receipts, event expenses and delegate payments are separate records."],
  "/admin/access": ["Manage roles and permissions", "Create a role and select permissions for existing tools.", "Find a user and assign global roles or one role per event team.", "Global permissions combine with team permissions. Keep at least one Super Admin and revoke staff duties before changing staff access."],
  "/admin/organizations": ["Create your event team", "Enter the organizing team or institution name.", "Open Manage events to create an event for that team.", "Each team keeps its own events and bookings separate."],
  "/admin/conferences": ["Set up an event", "Choose an event team, then click Create event.", "Follow the four steps and review your dates before saving.", "Add registration categories and fees, then publish when ready."],
  "/admin/setup": ["Complete event setup", "Manage categories and venues for the selected event team.", "Choose a venue and add its halls and seats.", "Select an event to manage committees. Committee membership does not grant account permissions."],
  "/admin/passes": ["Manage entry badges", "Choose an event and find the attendee's issued pass.", "Manage passes permission lets you create labels, change unused badges, replace QR codes or revoke unused passes.", "QR replacement invalidates old printouts immediately. Gate/session access is unchanged; configured area rules may use active pass types. Entry history cannot be reset."],
  "/admin/finance": ["Record verified payments", "Choose the event and find its invoice.", "Independently verify payment or complete a refund, then enter its receipt reference.", "This records money movements; it does not collect or transfer funds. Full refunds are allowed before entry only."],
  "/admin/settings": ["Prepare online payments", "Choose your planned payment provider and save the preference.", "Online payments stay disabled until secure integration is configured and tested.", "Use Require payment OFF or free registration to operate without a gateway."],
  "/admin/registrations": ["Review attendee registrations", "Choose an event and filter by Submitted to see new requests.", "Check attendee details and fees before approving or rejecting.", "Approval creates an invoice. Payment-required applications get a pass after payment; payment-optional applications get a pass immediately."],
  "/admin/program": ["Build your event schedule", "Add speaker profiles first so you can select them in a session.", "Set the session title, time, room, and speakers.", "Publish a session to show it publicly. Conflicting rooms and speaker times are blocked."],
  "/admin/research": ["Review research submissions", "Select the event and read the abstract and private full-paper PDF versions.", "Ask authors to upload papers before assigning reviewers. Paper uploads lock when review begins; authors cannot review their own work.", "Record a decision after at least one completed review."],
  "/admin/publications": ["Prepare books and proceedings", "Select accepted abstracts whose authors separately consented, and published sessions for program content.", "Generate an immutable private HTML draft, download and inspect its preview, then explicitly confirm release.", "Author withdrawal revokes affected drafts/releases. Private history remains, but downloaded copies cannot be recalled. Print or Save as PDF in your browser; private scientific PDFs are never included."],
  "/admin/certificates": ["Issue delegate certificates", "Choose an event that has ended and review eligible gate check-ins. Entry, approval, and payment clearance (paid or optional) are required.", "Record every session exit before issuing. Choose a template; credits sum only completed sessions. An issued certificate locks that attendee's attendance records.", "Confirm the issue, then use the verification link to check the saved certificate. Revoke only when needed, with a clear reason."],
  "/admin/sponsors": ["Set up sponsorships", "Create a package with benefits, a fee, available slots, and a deadline.", "Publish the package so sponsors can send requests before the event.", "Review requests below. Approval does not collect payment."],
  "/admin/hotels": ["Manage hotel bookings", "Add a hotel, then add its room types, prices, and room counts.", "Attendees request rooms from the public event page.", "Review booking requests below. Prices are estimates; payment is separate."],
  "/admin/stalls": ["Manage exhibition booths", "Add a booth option with its location, fee, capacity, and deadline.", "Publish it so exhibitors can apply before the event.", "Review booth requests below. Approval does not collect payment."],
  "/admin/staff": ["Assign event duties", "Ask each staff member to create an account first.", "Enter their email, choose a duty, and select a gate or session.", "Staff open their exact assigned gate from My event duties. Super Admins cannot be assigned as staff."],
  "/admin/attendance": ["Record entry at the gate", "Choose the active event and your assigned gate.", "Click the pass field and scan the printed QR card.", "Press Enter or Confirm entry. Entry is saved once; repeated passes are rejected."],
  "/admin/reports": ["Check event progress", "Select an event team and event.", "Review attendee, entry, research, and booking totals.", "Booking values are not proof of payment. Only your invoices show recorded payment status."],
  "/admin/communications": ["Send an event update", "Select the exact event and an approved-recipient audience.", "Write a short title and clear action; review the recipients before confirming.", "In-app delivery is active. Emergency broadcasts require a second explicit confirmation; external Email, SMS and WhatsApp delivery remains provider-configured and disabled."],
};

export default function AdminLayout({ children }) {
  const pathname = usePathname();
  const guide = guides[pathname];

  if (pathname === "/admin" || pathname === "/admin/conferences" || pathname === "/admin/registrations" || pathname === "/admin/finance" || pathname === "/admin/attendance" || pathname === "/admin/session-attendance") return children;

  return (
    <EventDashboardShell superAdmin contentAsDiv preserveSearch={pathname === "/admin/gates" || pathname === "/admin/staff" || pathname === "/admin/certificates"}>
      <div className="super-admin-layout">
        <AdminWorkspaceSidebar section={pathname === "/admin/requests" ? "requests" : undefined} />
        <div className="super-admin-main event-management-workspace admin-tool-content">
          {guide && <details className="admin-tool-guide">
            <summary>{guide[0]} — page instructions</summary>
            <ol>{guide.slice(1).map((instruction) => <li key={instruction}>{instruction}</li>)}</ol>
          </details>}
          {children}
        </div>
      </div>
    </EventDashboardShell>
  );
}
