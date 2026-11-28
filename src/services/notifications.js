import { api } from "./api";

export async function getNotifications(page = 1) {
  const response = await api.get("/notifications", { params: { page } });
  return response.data;
}

export async function markNotificationRead(notificationId) {
  const response = await api.patch(
    `/notifications/${encodeURIComponent(notificationId)}/read`,
  );
  return response.data.data;
}

export async function markAllNotificationsRead() {
  await api.patch("/notifications/read-all");
}
