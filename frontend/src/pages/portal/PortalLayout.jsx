import { Component, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import ToastContainer from "../../components/Toast";
import OverviewPanel from "./OverviewPanel";
import StudentsPanel from "./StudentsPanel";
import StaffPanel from "./StaffPanel";
import AttendancePanel from "./AttendancePanel";
import AssignmentsPanel from "./AssignmentsPanel";
import MaterialsPanel from "./MaterialsPanel";
import QuizzesPanel from "./QuizzesPanel";
import ExamsPanel from "./ExamsPanel";
import FeesPanel from "./FeesPanel";
import EventsPanel from "./EventsPanel";
import GalleryPanel from "./GalleryPanel";
import TeachingLogsPanel from "./TeachingLogsPanel";
import TeacherProfilePanel from "./TeacherProfilePanel";
import TimetablePanel from "./TimetablePanel";
import LiveClassesPanel from "./LiveClassesPanel";
import DoubtsPanel from "./DoubtsPanel";
import PerformancePanel from "./PerformancePanel";
import StudentSubjectsPanel from "./StudentSubjectsPanel";
import SubstitutionsPanel from "./SubstitutionsPanel";
import CalendarPanel from "./CalendarPanel";
import MeetingsPanel from "./MeetingsPanel";
import "../../styles/dashboard.css";

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: "fa-chart-pie", roles: ["admin", "teacher", "faculty", "student"] },
  { id: "my-subjects", label: "My Subjects", icon: "fa-layer-group", roles: ["student"] },
  { id: "students", label: "Students", icon: "fa-user-graduate", roles: ["admin", "coordinator", "sro"] },
  { id: "staff", label: "Staff & Teachers", icon: "fa-chalkboard-user", roles: ["admin", "coordinator"] },
  { id: "attendance", label: "Attendance", icon: "fa-clipboard-check", roles: ["admin", "teacher", "student"] },
  { id: "timetable", label: "Timetable", icon: "fa-calendar-days", roles: ["admin", "coordinator", "sro", "teacher", "student"] },
  { id: "calendar", label: "Academic Calendar", icon: "fa-calendar-check", roles: ["admin", "coordinator", "teacher", "student", "sro", "finance", "media", "faculty"] },
  { id: "meetings", label: "Meetings", icon: "fa-handshake", roles: ["admin", "coordinator", "teacher", "student"] },
  { id: "substitutions", label: "Substitute Periods", icon: "fa-repeat", roles: ["teacher", "coordinator", "admin"] },
  { id: "live-classes", label: "Live Classes", icon: "fa-video", roles: ["teacher", "student"] },
  { id: "doubts", label: "Ask a Doubt", icon: "fa-circle-question", roles: ["student", "teacher"] },
  { id: "performance", label: "Performance", icon: "fa-star-half-stroke", roles: ["teacher", "coordinator", "admin"] },
  { id: "assignments", label: "Assignments", icon: "fa-file-pen", roles: ["admin", "teacher", "student"] },
  { id: "materials", label: "Study Materials", icon: "fa-book-open", roles: ["teacher", "student"] },
  { id: "quizzes", label: "Quizzes & Tests", icon: "fa-stopwatch", roles: ["teacher", "student"] },
  { id: "exams", label: "Exams & Results", icon: "fa-award", roles: ["admin", "teacher", "student"] },
  { id: "fees", label: "Fee Management", icon: "fa-wallet", roles: ["admin", "finance", "faculty", "student"] },
  { id: "events", label: "Events & Notices", icon: "fa-bullhorn", roles: ["admin", "coordinator", "media", "teacher", "student", "sro", "finance", "faculty"] },
  { id: "gallery", label: "Campus Gallery", icon: "fa-images", roles: ["media", "admin", "coordinator"] },
  { id: "teaching-log", label: "Daily Teaching Log", icon: "fa-book", roles: ["admin", "coordinator", "teacher"] },
  { id: "teacher-profile", label: "My Teacher Profile", icon: "fa-id-badge", roles: ["teacher"] }
];

function getDefaultTab(role) {
  if (role === "finance") return "fees";
  if (role === "media") return "events";
  if (role === "sro" || role === "coordinator") return "students";
  return "overview";
}

class PanelErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }
  static getDerivedStateFromError(err) {
    return { hasError: true, message: err?.message || "Unexpected panel error" };
  }
  componentDidUpdate(prevProps) {
    if (prevProps.tabKey !== this.props.tabKey && this.state.hasError) {
      this.setState({ hasError: false, message: "" });
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="panel">
          <h3>Could not render this section</h3>
          <p style={{ color: "#991b1b", margin: "8px 0 14px" }}>{this.state.message}</p>
          <button type="button" className="btn-primary" onClick={() => this.setState({ hasError: false, message: "" })}>
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function playNotificationSound() {
  try {
    const audio = new Audio("/sounds/notification.wav");
    audio.volume = 0.6;
    audio.play().catch(() => {});
  } catch {
    // ignore audio errors when blocked by autoplay policy
  }
}

export default function PortalLayout() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState(() => {
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    return params?.get("tab") || getDefaultTab(user?.role);
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [floatingAlerts, setFloatingAlerts] = useState([]);
  const [notifPermission, setNotifPermission] = useState(() =>
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "denied"
  );
  const seenNotifIds = useRef(new Set());
  const firstNotifPoll = useRef(true);

  const showToast = useCallback((message, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((p) => [...p, { id, message, type }]);
    setTimeout(() => setToasts((p) => p.filter((t) => t.id !== id)), 3200);
  }, []);

  const pushFloatingAlert = useCallback((n) => {
    const key = `${n._id}-${Date.now()}`;
    playNotificationSound();
    setFloatingAlerts((prev) => [{ ...n, alertKey: key }, ...prev].slice(0, 3));
    setTimeout(() => {
      setFloatingAlerts((prev) => prev.filter((item) => item.alertKey !== key));
    }, 6800);
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await api.getNotifications();
      const now = new Date();
      const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      const list = (res.data || []).filter((n) => !n.expiresAt || n.expiresAt >= today);
      setNotifications(list);
      setUnreadCount(list.filter((n) => !n.isRead).length);

      if (firstNotifPoll.current) {
        list.forEach((n) => seenNotifIds.current.add(n._id));
        firstNotifPoll.current = false;
        const unreadInitial = list.filter((n) => !n.isRead).slice(0, 2);
        unreadInitial.forEach((n, idx) => {
          setTimeout(() => pushFloatingAlert(n), 1000 + idx * 550);
        });
      } else {
        list.forEach((n) => {
          if (!seenNotifIds.current.has(n._id) && !n.isRead) {
            seenNotifIds.current.add(n._id);
            pushFloatingAlert(n);
            if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
              new Notification(n.title, { body: n.message, icon: "/images/logo.png" });
            }
          }
        });
      }
    } catch {
      // ignore transient poll errors
    }
  }, [pushFloatingAlert]);

  const registerBackgroundPush = useCallback(async () => {
    try {
      if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      if (Notification.permission !== "granted") return;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        const keyRes = await api.getVapidPublicKey();
        if (!keyRes?.publicKey) return;
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyRes.publicKey)
        });
      }
      await api.subscribePush(sub.toJSON());
    } catch {
      // ignore unsupported browser push
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      registerBackgroundPush();
    }
    const timer = setInterval(fetchNotifications, 12000);
    return () => clearInterval(timer);
  }, [fetchNotifications, registerBackgroundPush]);

  const requestDesktopNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === "granted") {
      await registerBackgroundPush();
      showToast("Background & system notifications enabled!");
    }
  };

  const handleOpenNotif = async (n) => {
    if (!n.isRead) {
      await api.markNotificationRead(n._id).catch(() => {});
      fetchNotifications();
    }
    setNotifOpen(false);
    if (n.linkTab) setActiveTab(n.linkTab);
  };

  const handleMarkAllRead = async () => {
    await api.markAllNotificationsRead().catch(() => {});
    fetchNotifications();
  };

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user?.role));
  const currentTabItem = visibleNav.find((n) => n.id === activeTab) || visibleNav[0];
  const currentTab = currentTabItem ? currentTabItem.id : "overview";
  const initials = (user?.name || "HS").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="dash-app">
      <div className={`sidebar-backdrop ${sidebarOpen ? "is-open" : ""}`} onClick={() => setSidebarOpen(false)} />

      <aside className={`sidebar ${sidebarOpen ? "is-open" : ""}`} aria-label="Dashboard Navigation">
        <div className="sidebar-brand">
          <img src="/images/logo.png" alt="Hillsinai logo" />
          <div><h2>HILLSINAI</h2><span>Smart Campus</span></div>
          <button type="button" className="icon-btn mobile-only" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="sidebar-user">
          <div className="user-avatar">{initials}</div>
          <div className="user-meta">
            <strong>{user?.name}</strong>
            <span className="role-badge">{user?.role?.toUpperCase()}</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {visibleNav.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${currentTab === item.id ? "is-active" : ""}`}
              onClick={() => {
                setActiveTab(item.id);
                setSidebarOpen(false);
              }}
            >
              <i className={`fa-solid ${item.icon}`} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <Link to="/" className="sidebar-action"><i className="fa-solid fa-globe" /><span>Campus Website</span></Link>
          <button type="button" className="sidebar-action danger" onClick={logout}>
            <i className="fa-solid fa-right-from-bracket" /><span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="dash-main">
        <header className="dash-topbar">
          <div className="topbar-left">
            <div>
              <h1>{currentTabItem?.label || "Dashboard Overview"}</h1>
              <p>Markaz Knowledge City · Academic Year 2026–27</p>
            </div>
          </div>
          <div className="topbar-right">
            <div className="notif-wrap" style={{ position: "relative" }}>
              <button
                type="button"
                className="btn-soft"
                onClick={() => setNotifOpen((p) => !p)}
                aria-label="Notifications"
                style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <i className="fa-solid fa-bell" />
                {unreadCount > 0 && (
                  <span
                    style={{
                      background: "#dc2626",
                      color: "#fff",
                      fontSize: 11,
                      fontWeight: 700,
                      borderRadius: 999,
                      padding: "1px 6px",
                      lineHeight: 1.4
                    }}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="notif-dropdown">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <strong style={{ fontSize: 14 }}>Notifications ({unreadCount} unread)</strong>
                    {unreadCount > 0 && (
                      <button type="button" className="btn-soft" style={{ padding: "4px 8px", fontSize: 11 }} onClick={handleMarkAllRead}>
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifPermission === "default" && (
                    <button
                      type="button"
                      className="btn-primary btn-full"
                      style={{ marginBottom: 8, padding: "6px 10px", fontSize: 12 }}
                      onClick={requestDesktopNotifications}
                    >
                      Enable Desktop System Alerts
                    </button>
                  )}
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {notifications.length ? (
                      notifications.map((n) => (
                        <button
                          key={n._id}
                          type="button"
                          onClick={() => handleOpenNotif(n)}
                          style={{
                            textAlign: "left",
                            padding: "8px 10px",
                            borderRadius: 10,
                            border: "1px solid rgba(52,69,53,0.12)",
                            background: n.isRead ? "#f8faf7" : "#edf5ea",
                            cursor: "pointer"
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                            <strong style={{ fontSize: 12.5, color: "#1b261d" }}>{n.title}</strong>
                            {!n.isRead && <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#344535", flexShrink: 0, marginTop: 4 }} />}
                          </div>
                          <p style={{ margin: "3px 0 0", fontSize: 12, color: "#4a5d4c" }}>{n.message}</p>
                        </button>
                      ))
                    ) : (
                      <p style={{ fontSize: 12.5, color: "#5b7850", margin: "6px 0" }}>No notifications yet.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="date-pill">
              <i className="fa-regular fa-calendar" />
              <span>{new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
            </div>
            <Link to="/updates" className="btn-soft">Official Updates</Link>
          </div>
        </header>

        <main className="dash-content">
          <section className="dash-panel is-active tab-panel">
            <PanelErrorBoundary tabKey={currentTab}>
              {currentTab === "overview" && <OverviewPanel onNavigateTab={setActiveTab} showToast={showToast} />}
              {currentTab === "my-subjects" && <StudentSubjectsPanel showToast={showToast} />}
              {currentTab === "students" && <StudentsPanel showToast={showToast} />}
              {currentTab === "staff" && <StaffPanel showToast={showToast} />}
              {currentTab === "attendance" && <AttendancePanel showToast={showToast} />}
              {currentTab === "timetable" && <TimetablePanel />}
              {currentTab === "calendar" && <CalendarPanel showToast={showToast} />}
              {currentTab === "meetings" && <MeetingsPanel showToast={showToast} />}
              {currentTab === "substitutions" && <SubstitutionsPanel showToast={showToast} onNavigateTab={setActiveTab} />}
              {currentTab === "live-classes" && <LiveClassesPanel showToast={showToast} />}
              {currentTab === "doubts" && <DoubtsPanel showToast={showToast} />}
              {currentTab === "performance" && <PerformancePanel showToast={showToast} />}
              {currentTab === "assignments" && <AssignmentsPanel showToast={showToast} />}
              {currentTab === "materials" && <MaterialsPanel showToast={showToast} />}
              {currentTab === "quizzes" && <QuizzesPanel showToast={showToast} />}
              {currentTab === "exams" && <ExamsPanel showToast={showToast} />}
              {currentTab === "fees" && <FeesPanel showToast={showToast} />}
              {currentTab === "events" && <EventsPanel showToast={showToast} />}
              {currentTab === "gallery" && <GalleryPanel showToast={showToast} />}
              {currentTab === "teaching-log" && <TeachingLogsPanel showToast={showToast} />}
              {currentTab === "teacher-profile" && <TeacherProfilePanel showToast={showToast} />}
            </PanelErrorBoundary>
          </section>
        </main>
      </div>

      {floatingAlerts.length > 0 && (
        <div className="notif-slide-stack" aria-live="polite">
          {floatingAlerts.map((n) => (
            <div
              key={n.alertKey}
              className="notif-slide-card"
              onClick={() => {
                setFloatingAlerts((p) => p.filter((x) => x.alertKey !== n.alertKey));
                handleOpenNotif(n);
              }}
              role="button"
              tabIndex={0}
            >
              <div className="notif-slide-head">
                <span className="notif-slide-badge">
                  <i className="fa-solid fa-bell" /> New Alert
                </span>
                <button
                  type="button"
                  className="notif-slide-close"
                  aria-label="Dismiss notification"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFloatingAlerts((p) => p.filter((x) => x.alertKey !== n.alertKey));
                  }}
                >
                  ×
                </button>
              </div>
              <strong>{n.title}</strong>
              <p>{n.message}</p>
            </div>
          ))}
        </div>
      )}

      <ToastContainer toasts={toasts} />
      {!sidebarOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <button
            type="button"
            className="icon-btn mobile-only mobile-floating-menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <i className="fa-solid fa-bars" />
          </button>,
          document.body
        )}
    </div>
  );
}
