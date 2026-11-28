"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppIcon from "@/components/AppIcon";
import EventDashboardShell from "@/components/EventDashboardShell";
import { getApiError } from "@/services/auth";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/services/notifications";

export default function NotificationsPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isMarkingAllRead, setIsMarkingAllRead] = useState(false);

  useEffect(() => {
    let active = true;

    getNotifications()
      .then((result) => {
        if (!active) return;
        setNotifications(result.data);
        setUnreadCount(result.meta.unread_count);
        setLastPage(result.meta.last_page);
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

  async function handleLoadMore() {
    setError("");
    setIsLoadingMore(true);

    try {
      const result = await getNotifications(page + 1);
      setNotifications((current) => [...current, ...result.data]);
      setUnreadCount(result.meta.unread_count);
      setPage(result.meta.current_page);
      setLastPage(result.meta.last_page);
    } catch (requestError) {
      if (requestError.response?.status === 401) router.replace("/login");
      else setError(getApiError(requestError));
    } finally {
      setIsLoadingMore(false);
    }
  }

  async function handleMarkAllRead() {
    setError("");
    setIsMarkingAllRead(true);

    try {
      await markAllNotificationsRead();
      const readAt = new Date().toISOString();
      setNotifications((current) =>
        current.map((notification) => ({ ...notification, read_at: notification.read_at || readAt })),
      );
      setUnreadCount(0);
    } catch (requestError) {
      if (requestError.response?.status === 401) router.replace("/login");
      else setError(getApiError(requestError));
    } finally {
      setIsMarkingAllRead(false);
    }
  }

  async function handleOpenNotification(event, notification) {
    event.preventDefault();
    setError("");

    try {
      if (!notification.read_at) {
        const updatedNotification = await markNotificationRead(notification.id);
        setNotifications((current) =>
          current.map((item) => item.id === notification.id ? updatedNotification : item),
        );
        setUnreadCount((count) => Math.max(0, count - 1));
      }

      router.push(notification.action_url);
    } catch (requestError) {
      if (requestError.response?.status === 401) router.replace("/login");
      else setError(getApiError(requestError));
    }
  }

  return (
    <EventDashboardShell personal>
      <section className="workspace-content personal-tool-content personal-notifications">
        <span className="eyebrow">YOUR WORKSPACE</span>
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
          <div>
            <h1>Notifications</h1>
            <p className="text-secondary mb-0">
              Workflow updates and decisions for your conference activity.
            </p>
          </div>
          <button
            className="btn btn-outline-secondary"
            type="button"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0 || isMarkingAllRead}
          >
            {isMarkingAllRead ? "Marking as read..." : `Mark all as read${unreadCount ? ` (${unreadCount})` : ""}`}
          </button>
        </div>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {isLoading ? (
          <div className="dashboard-loading">
            <span className="spinner-border text-primary" role="status" />
            <p>Loading your notifications...</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="account-panel">
            <div className="admin-shortcut-icon"><AppIcon name="bell" /></div>
            <div>
              <h2>No notifications yet</h2>
              <p className="mb-0">Updates about your applications and assignments will appear here.</p>
            </div>
          </div>
        ) : (
          <>
            <div className="d-grid gap-3">
              {notifications.map((notification) => (
                <Link
                  className={`account-panel text-decoration-none text-reset ${notification.read_at ? "" : "notification-unread"}`}
                  href={notification.action_url}
                  key={notification.id}
                  onClick={(event) => handleOpenNotification(event, notification)}
                >
                  <div className="admin-shortcut-icon"><AppIcon name="bell" /></div>
                  <div className="flex-grow-1">
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <h2 className="h5 mb-0">{notification.title}</h2>
                      {!notification.read_at && <span className="role-tag">New</span>}
                    </div>
                    <p className="mb-1 mt-2">{notification.message}</p>
                    <small className="text-secondary">{new Date(notification.created_at).toLocaleString()}</small>
                  </div>
                  <AppIcon name="arrow-right" />
                </Link>
              ))}
            </div>
            {page < lastPage && (
              <div className="text-center mt-4">
                <button
                  className="btn btn-outline-secondary"
                  type="button"
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                >
                  {isLoadingMore ? "Loading..." : "Load more"}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </EventDashboardShell>
  );
}
