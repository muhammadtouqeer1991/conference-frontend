import { api } from "./api";
import { getAllRecords } from "./admin-events";

function conferencePath(organizationId, conferenceId) {
  return `/organizations/${encodeURIComponent(organizationId)}/conferences/${encodeURIComponent(conferenceId)}`;
}

export async function getMyCertificates() {
  const [participation, roles] = await Promise.all([
    getAllRecords("/certificates/mine"),
    getAllRecords("/role-certificates/mine"),
  ]);
  return { data: [...participation, ...roles].sort((a, b) => new Date(b.issued_at) - new Date(a.issued_at)) };
}

export async function verifyCertificate(code) {
  const response = await api.get(`/certificates/verify/${encodeURIComponent(code)}`);
  return response.data.data;
}

export async function getEligibleCertificateAttendees(organizationId, conferenceId, filters = {}) {
  const response = await api.get(
    `${conferencePath(organizationId, conferenceId)}/certificates/eligible`,
    { params: filters },
  );
  return response.data;
}

export async function getConferenceCertificates(organizationId, conferenceId) {
  return { data: await getAllRecords(`${conferencePath(organizationId, conferenceId)}/certificates`) };
}

export async function getCertificateConfiguration(organizationId, conferenceId) {
  return (await api.get(`${conferencePath(organizationId, conferenceId)}/certificate-configuration`)).data.data;
}

export async function getEligibleRoleCertificates(organizationId, conferenceId, certificateType) {
  return getAllRecords(`${conferencePath(organizationId, conferenceId)}/role-certificates/eligible?certificate_type=${encodeURIComponent(certificateType)}`);
}

export async function getRoleCertificates(organizationId, conferenceId) {
  return { data: await getAllRecords(`${conferencePath(organizationId, conferenceId)}/role-certificates`) };
}

export async function issueRoleCertificate(organizationId, conferenceId, certificateType, sourceId, templateId) {
  const response = await api.post(`${conferencePath(organizationId, conferenceId)}/role-certificates`, {
    certificate_type: certificateType,
    source_id: sourceId,
    certificate_template_id: templateId || null,
  });
  return response.data.data;
}

export async function revokeRoleCertificate(organizationId, conferenceId, certificateId, reason) {
  const response = await api.post(`${conferencePath(organizationId, conferenceId)}/role-certificates/${encodeURIComponent(certificateId)}/revoke`, { reason });
  return response.data.data;
}

export async function emailRoleCertificate(organizationId, conferenceId, certificateId) {
  const response = await api.post(`${conferencePath(organizationId, conferenceId)}/role-certificates/${encodeURIComponent(certificateId)}/email`, { confirmed: true });
  return response.data.data;
}

export async function issueParticipationCertificate(organizationId, conferenceId, checkInId, templateId) {
  const response = await api.post(
    `${conferencePath(organizationId, conferenceId)}/check-ins/${encodeURIComponent(checkInId)}/certificate`,
    { certificate_template_id: templateId || null },
  );
  return response.data.data;
}

export async function revokeParticipationCertificate(organizationId, conferenceId, certificateId, reason) {
  const response = await api.post(
    `${conferencePath(organizationId, conferenceId)}/certificates/${encodeURIComponent(certificateId)}/revoke`,
    { reason },
  );
  return response.data.data;
}
