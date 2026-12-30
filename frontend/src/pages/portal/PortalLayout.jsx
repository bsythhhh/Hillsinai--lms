import { Component, useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  Award,
  BadgeCheck,
  BarChart3,
  Bell,
  BookOpen,
  BookText,
  Bot,
  Briefcase,
  Calendar,
  CalendarCheck2,
  CalendarDays,
  ClipboardCheck,
  Code2,
  CreditCard,
  FilePenLine,
  Globe,
  GraduationCap,
  Handshake,
  HelpCircle,
  Images,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Repeat,
  Timer,
  TrendingUp,
  Users,
  Video,
  Wallet,
  X
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { canTeacherAccessCodingLab } from "../../utils/teacherScope";
import { api, getNotificationStreamUrl } from "../../services/api";
import ToastContainer from "../../components/Toast";
import Modal from "../../components/Modal";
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
import StudentAiPanel from "./StudentAiPanel";
import TeacherAiPanel from "./TeacherAiPanel";
import StudentAnalyticsPanel from "./StudentAnalyticsPanel";
import TeacherAnalyticsPanel from "./TeacherAnalyticsPanel";
import TeacherFlashcardsPanel from "./TeacherFlashcardsPanel";
import StudentFlashcardsPanel from "./StudentFlashcardsPanel";
import TeacherModuleTestsPanel from "./TeacherModuleTestsPanel";
import StudentModuleTestsPanel from "./StudentModuleTestsPanel";
import ModuleTestMonitorPanel from "./ModuleTestMonitorPanel";
import StudentCodingPlaygroundPanel from "./StudentCodingPlaygroundPanel";
import TeacherCodingLabPanel from "./TeacherCodingLabPanel";
import CoordinatorCertificatesPanel from "./CoordinatorCertificatesPanel";
import StudentCertificatesPanel from "./StudentCertificatesPanel";
import CoordinatorPlacementsPanel from "./CoordinatorPlacementsPanel";
import StudentPlacementsPanel from "./StudentPlacementsPanel";
import SroIdCardPanel from "./SroIdCardPanel";
import StudentIdCardPanel from "./StudentIdCardPanel";
import "../../styles/dashboard.css";

const NAV_ITEMS = [
  { id: "overview", label: "Overview", category: "Core", icon: LayoutDashboard, roles: ["admin", "teacher", "faculty", "student"] },
  { id: "my-subjects", label: "My Subjects", category: "Core", icon: Layers, roles: ["student"] },
  { id: "students", label: "Students", category: "Operations", icon: GraduationCap, roles: ["admin", "coordinator", "sro"] },
  { id: "id-card-management", label: "Student ID Card Management", category: "Operations", icon: CreditCard, roles: ["sro"] },
  { id: "my-id-card", label: "My ID Card", category: "Core", icon: CreditCard, roles: ["student"] },
  { id: "staff", label: "Staff & Teachers", category: "Operations", icon: Users, roles: ["admin", "coordinator"] },
  { id: "attendance", label: "Attendance", category: "Academics", icon: ClipboardCheck, roles: ["admin", "coordinator", "teacher", "student"] },
  { id: "timetable", label: "Timetable", category: "Academics", icon: CalendarDays, roles: ["admin", "coordinator", "sro", "teacher", "student"] },
  { id: "calendar", label: "Academic Calendar", category: "Academics", icon: CalendarCheck2, roles: ["admin", "coordinator", "teacher", "student", "sro", "finance", "media", "faculty"] },
  { id: "meetings", label: "Meetings", category: "Engagement", icon: Handshake, roles: ["admin", "coordinator", "teacher", "student"] },
  { id: "substitutions", label: "Substitute Periods", category: "Operations", icon: Repeat, roles: ["teacher", "coordinator", "admin"] },
  { id: "live-classes", label: "Live Classes", category: "Academics", icon: Video, roles: ["teacher", "student"] },
  { id: "doubts", label: "Ask a Doubt", category: "Engagement", icon: HelpCircle, roles: ["student", "teacher"] },
  { id: "performance", label: "Performance", category: "Academics", icon: TrendingUp, roles: ["teacher", "coordinator", "admin"] },
  { id: "my-performance", label: "My Performance", category: "Academics", icon: BarChart3, roles: ["student"] },
  { id: "performance-analytics", label: "Performance Analytics", category: "Academics", icon: BarChart3, roles: ["teacher"] },
  { id: "assignments", label: "Assignments", category: "Academics", icon: FilePenLine, roles: ["teacher", "student"] },
  { id: "materials", label: "Study Materials", category: "Academics", icon: BookOpen, roles: ["teacher", "student"] },
  { id: "student-flashcards", label: "Flashcards", category: "Academics", icon: Layers, roles: ["student"] },
  { id: "flashcards", label: "Flashcard Management", category: "Academics", icon: Layers, roles: ["teacher"] },
  { id: "quizzes", label: "Quizzes & Tests", category: "Academics", icon: Timer, roles: ["teacher", "student"] },
  { id: "exams", label: "Exams & Results", category: "Academics", icon: Award, roles: ["admin", "teacher", "student"] },
  { id: "module-tests", label: "Module Test Management", category: "Academics", icon: FilePenLine, roles: ["teacher"] },
  { id: "module-test", label: "Module Test", category: "Academics", icon: FilePenLine, roles: ["student"] },
  { id: "module-test-monitoring", label: "Module Test Monitoring", category: "Operations", icon: ClipboardCheck, roles: ["admin", "coordinator"] },
  { id: "certificate-approval", label: "Certificate Approval", category: "Operations", icon: Award, roles: ["coordinator"] },
  { id: "my-certificates", label: "My Certificates", category: "Academics", icon: Award, roles: ["student", "teacher", "faculty"] },
  { id: "internship-placement", label: "Internship & Placement", category: "Engagement", icon: Briefcase, roles: ["coordinator", "student"] },
  { id: "fees", label: "Fee Management", category: "Operations", icon: Wallet, roles: ["admin", "finance", "faculty", "student"] },
  { id: "events", label: "Events & Notices", category: "Engagement", icon: Megaphone, roles: ["admin", "coordinator", "media", "teacher", "student", "sro", "finance", "faculty"] },
  { id: "gallery", label: "Campus Gallery", category: "Engagement", icon: Images, roles: ["media", "admin", "coordinator"] },
  { id: "teaching-log", label: "Daily Teaching Log", category: "Operations", icon: BookText, roles: ["admin", "coordinator", "teacher"] },
  { id: "ai-study", label: "AI Study Assistant", category: "Academics", icon: Bot, roles: ["student"] },
  { id: "coding-playground", label: "Coding Playground", category: "Academics", icon: Code2, roles: ["student"] },
  { id: "coding-lab", label: "Coding Lab Management", category: "Academics", icon: Code2, roles: ["teacher"], requiresCodingLab: true },
  { id: "ai-teaching", label: "AI Teaching Assistant", category: "Academics", icon: Bot, roles: ["teacher"] },
  { id: "teacher-profile", label: "My Teacher Profile", category: "Core", icon: BadgeCheck, roles: ["teacher"] }
];

const NAV_CATEGORIES = ["Core", "Academics", "Engagement", "Operations"];

function getPortalLabel(role) {
  switch (role) {
    case "admin": return "Admin Portal";
    case "coordinator": return "Coordinator Portal";
    case "sro": return "SRO Portal";
    case "finance":
    case "faculty": return "Finance Portal";
    case "media": return "HillsMedia Portal";
    case "teacher": return "Faculty Portal";
    case "student": return "Student Portal";
    default: return "Campus Portal";
  }
}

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

let cachedNotifAudio = null;
function playNotificationSound(enabled = true) {
  if (!enabled || typeof window === "undefined") return;
  try {
    if (!cachedNotifAudio) {
      cachedNotifAudio = new Audio("/sounds/notification.wav");
      cachedNotifAudio.volume = 0.6;
      cachedNotifAudio.preload = "auto";
    }
    cachedNotifAudio.currentTime = 0;
    cachedNotifAudio.play().catch(() => {});
  } catch {
    // ignore audio errors when blocked by autoplay policy
  }
}

function getOrCreateDeviceInfo() {
  if (typeof window === "undefined") {
    return { deviceId: "", deviceName: "Web Browser", platform: "web" };
  }
  let deviceId = "";
  try {
    deviceId = localStorage.getItem("hillsinai_device_id") || "";
    if (!deviceId) {
      deviceId = (crypto?.randomUUID ? crypto.randomUUID() : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
      localStorage.setItem("hillsinai_device_id", deviceId);
    }
  } catch {
    deviceId = `dev-${Date.now()}`;
  }
  const ua = navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const platform = isIos ? "ios" : isAndroid ? "android" : "desktop";
  const deviceName = isIos ? "iPhone / iPad" : isAndroid ? "Android Phone" : "Desktop Browser";
  return { deviceId, deviceName, platform };
}

export default function PortalLayout() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState(() => {
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    return params?.get("tab") || getDefaultTab(user?.role);
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("hillsinai_sidebar_collapsed") === "1";
    } catch {
      return false;
    }
  });
  const [toasts, setToasts] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [floatingAlerts, setFloatingAlerts] = useState([]);
  const [notifPermission, setNotifPermission] = useState(() =>
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "denied"
  );
  const [pushActive, setPushActive] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [deviceCount, setDeviceCount] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      return localStorage.getItem("hillsinai_notif_sound") !== "0";
    } catch {
      return true;
    }
  });
  const soundEnabledRef = useRef(soundEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);
  const deviceInfoRef = useRef(getOrCreateDeviceInfo());
  const [announceOpen, setAnnounceOpen] = useState(false);
  const [announcing, setAnnouncing] = useState(false);
  const [announceForm, setAnnounceForm] = useState({
    title: "",
    message: "",
    audience: "students",
    year: user?.role === "teacher" && user?.years?.[0] ? user.years[0] : "all",
    subject: user?.role === "teacher" && user?.subjects?.[0] ? user.subjects[0] : "",
    linkTab: "overview"
  });
  const seenNotifIds = useRef(new Set());
  const firstNotifPoll = useRef(true);

  const showToast = useCallback((message, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((p) => [...p, { id, message, type }]);
    setTimeout(() => setToasts((p) => p.filter((t) => t.id !== id)), 3200);
  }, []);

  const pushFloatingAlert = useCallback((n) => {
    const key = `${n._id}-${Date.now()}`;
    playNotificationSound(soundEnabledRef.current);
    setFloatingAlerts((prev) => [{ ...n, alertKey: key }, ...prev].slice(0, 3));
    setTimeout(() => {
      setFloatingAlerts((prev) => prev.filter((item) => item.alertKey !== key));
    }, 4800);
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
          setTimeout(() => pushFloatingAlert(n), 150 + idx * 120);
        });
      } else {
        list.forEach((n) => {
          if (!seenNotifIds.current.has(n._id) && !n.isRead) {
            seenNotifIds.current.add(n._id);
            pushFloatingAlert(n);
          }
        });
      }
    } catch {
      // ignore transient poll errors
    }
  }, [pushFloatingAlert]);

  const registerBackgroundPush = useCallback(async () => {
    try {
      if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) return false;
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      if (Notification.permission !== "granted") {
        setPushActive(false);
        return false;
      }

      const keyRes = await api.getVapidPublicKey();
      if (!keyRes?.publicKey) return false;
      const expectedKey = urlBase64ToUint8Array(keyRes.publicKey);

      let sub = await reg.pushManager.getSubscription();
      if (sub && sub.options?.applicationServerKey) {
        const currentKey = new Uint8Array(sub.options.applicationServerKey);
        const mismatch =
          currentKey.length !== expectedKey.length ||
          currentKey.some((byte, idx) => byte !== expectedKey[idx]);
        if (mismatch) {
          await sub.unsubscribe().catch(() => {});
          sub = null;
        }
      }

      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: expectedKey
        });
      }
      await api.subscribePush({
        subscription: sub.toJSON(),
        deviceId: deviceInfoRef.current.deviceId,
        deviceName: deviceInfoRef.current.deviceName,
        platform: deviceInfoRef.current.platform
      });
      setPushActive(true);
      return true;
    } catch {
      setPushActive(false);
      return false;
    }
  }, []);

  const disableBackgroundPush = async () => {
    setPushBusy(true);
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        if (sub) {
          await api.unsubscribePush(sub.endpoint, deviceInfoRef.current.deviceId).catch(() => {});
          await sub.unsubscribe();
        }
      }
      setPushActive(false);
      showToast("Push notifications disabled on this device");
    } catch (err) {
      showToast(err?.message || "Could not disable push notifications", "error");
    } finally {
      setPushBusy(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      registerBackgroundPush();
    }

    let es = null;
    let sseConnected = false;
    if (typeof window !== "undefined" && "EventSource" in window) {
      const streamUrl = getNotificationStreamUrl(deviceInfoRef.current.deviceId);
      if (streamUrl) {
        es = new EventSource(streamUrl);
        es.addEventListener("connected", () => {
          sseConnected = true;
        });
        es.onerror = () => {
          sseConnected = false;
        };
        es.addEventListener("notification", (evt) => {
          try {
            const incoming = JSON.parse(evt.data);
            if (!incoming?._id || seenNotifIds.current.has(incoming._id)) return;
            seenNotifIds.current.add(incoming._id);
            setNotifications((prev) => [incoming, ...prev.filter((x) => x._id !== incoming._id)].slice(0, 40));
            setUnreadCount((c) => c + 1);
            pushFloatingAlert(incoming);
          } catch {
            // ignore malformed SSE frame
          }
        });
        es.addEventListener("notification_removed", (evt) => {
          try {
            const payload = JSON.parse(evt.data);
            const targetSourceId = String(payload?.sourceId || "");
            if (!targetSourceId) return;
            setNotifications((prev) => {
              const next = prev.filter((x) => String(x.sourceId || "") !== targetSourceId);
              setUnreadCount(next.filter((x) => !x.isRead).length);
              return next;
            });
          } catch {
            // ignore malformed SSE frame
          }
        });
      }
    }

    const onWake = () => {
      if (document.visibilityState === "visible") fetchNotifications();
    };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", fetchNotifications);
    window.addEventListener("online", fetchNotifications);

    // Fast 4s fallback when SSE isn't connected; 30s safety sync when SSE is active
    const fastTimer = setInterval(() => {
      if (!sseConnected) fetchNotifications();
    }, 4000);
    const safetyTimer = setInterval(fetchNotifications, 30000);

    return () => {
      if (es) es.close();
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", fetchNotifications);
      window.removeEventListener("online", fetchNotifications);
      clearInterval(fastTimer);
      clearInterval(safetyTimer);
    };
  }, [fetchNotifications, registerBackgroundPush, pushFloatingAlert]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return undefined;
    const onSwMessage = (event) => {
      if (event.data?.type === "NAVIGATE_TAB" && event.data?.tab) {
        setActiveTab(event.data.tab);
        setNotifOpen(false);
      } else if (event.data?.type === "PUSH_RECEIVED") {
        fetchNotifications();
      }
    };
    navigator.serviceWorker.addEventListener("message", onSwMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onSwMessage);
  }, []);

  const requestDesktopNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window) || !("PushManager" in window)) {
      showToast("Push notifications are not supported in this browser", "error");
      return;
    }
    setPushBusy(true);
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === "granted") {
        const ok = await registerBackgroundPush();
        if (ok) {
          showToast("Real-time push notifications enabled!");
        } else {
          showToast("Could not register push subscription on this device", "error");
        }
      } else if (perm === "denied") {
        showToast("Notifications blocked. Enable them in browser site settings.", "error");
      }
    } finally {
      setPushBusy(false);
    }
  };

  const handleSendTestPush = async () => {
    setPushBusy(true);
    try {
      const res = await api.sendTestPush();
      if (res.delivered > 0) {
        showToast(`Test push delivered to ${res.delivered} device(s)!`);
      } else if (res.totalSubscriptions === 0) {
        showToast("No active device subscription found. Click Enable Push first.", "error");
      } else {
        showToast("Push delivery failed or subscription expired. Re-enable push.", "error");
      }
    } catch (err) {
      showToast(err?.message || "Failed to send test push", "error");
    } finally {
      setPushBusy(false);
    }
  };

  const handleSendAnnouncement = async (e) => {
    e.preventDefault();
    if (announcing) return;
    setAnnouncing(true);
    try {
      await api.sendAnnouncement(announceForm);
      showToast("Announcement & push notification sent!");
      setAnnounceOpen(false);
      setAnnounceForm((p) => ({ ...p, title: "", message: "" }));
      fetchNotifications();
    } catch (err) {
      showToast(err?.message || "Failed to send announcement", "error");
    } finally {
      setAnnouncing(false);
    }
  };

  const handleLogout = async () => {
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        if (sub) await api.unsubscribePush(sub.endpoint, deviceInfoRef.current.deviceId).catch(() => {});
      }
    } catch {
      // ignore
    }
    logout();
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

  const visibleNav = NAV_ITEMS.filter(
    (item) => item.roles.includes(user?.role) && (!item.requiresCodingLab || canTeacherAccessCodingLab(user))
  );
  const currentTabItem = visibleNav.find((n) => n.id === activeTab) || visibleNav[0];
  const currentTab = currentTabItem ? currentTabItem.id : "overview";
  const initials = (user?.name || "HS").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className={`dash-app ${sidebarCollapsed ? "is-collapsed" : ""}`}>
      <div className={`sidebar-backdrop ${sidebarOpen ? "is-open" : ""}`} onClick={() => setSidebarOpen(false)} />

      <aside className={`sidebar ${sidebarOpen ? "is-open" : ""} ${sidebarCollapsed ? "is-collapsed" : ""}`} aria-label="Dashboard Navigation">
        <div className="sidebar-brand">
          <img src="/images/logo.png" alt="Hillsinai logo" />
          <div className="sidebar-brand-text">
            <h2>HILLSINAI</h2>
            <span>{getPortalLabel(user?.role)}</span>
          </div>
          <button
            type="button"
            className="icon-btn desktop-only sidebar-collapse-btn"
            onClick={() => {
              setSidebarCollapsed((p) => {
                const next = !p;
                try { localStorage.setItem("hillsinai_sidebar_collapsed", next ? "1" : "0"); } catch {}
                return next;
              });
            }}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
          <button type="button" className="icon-btn mobile-only" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>

        <button
          type="button"
          className="sidebar-user sidebar-user-btn"
          onClick={() => {
            setProfileOpen(true);
            api.getMyDevices().then((r) => setDeviceCount(r?.count || 0)).catch(() => {});
          }}
          title={`View Profile · ${user?.name || ""}`}
        >
          <div className="user-avatar">{initials}</div>
          <div className="user-meta">
            <strong>{user?.name}</strong>
            <span className="role-badge">{user?.role?.toUpperCase()}</span>
          </div>
        </button>

        <nav className="sidebar-nav">
          {NAV_CATEGORIES.map((cat) => {
            const catItems = visibleNav.filter((item) => item.category === cat);
            if (!catItems.length) return null;
            return (
              <div key={cat} className="nav-group">
                {!sidebarCollapsed && <div className="nav-group-label">{cat}</div>}
                {catItems.map((item) => {
                  const IconComp = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={item.label}
                      className={`nav-item ${currentTab === item.id ? "is-active" : ""}`}
                      onClick={() => {
                        setActiveTab(item.id);
                        setSidebarOpen(false);
                      }}
                    >
                      <IconComp size={18} strokeWidth={2} className="nav-item-icon" />
                      <span className="nav-item-label">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <Link to="/" className="sidebar-action" title="Campus Website">
            <Globe size={17} />
            <span>Campus Website</span>
          </Link>
          <button type="button" className="sidebar-action danger" onClick={handleLogout} title="Logout">
            <LogOut size={17} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="dash-main">
        <header className="dash-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-only topbar-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <div className="topbar-title-wrap">
              <h1>{currentTabItem?.label || "Dashboard Overview"}</h1>
              <p>{user?.name ? `${user.name} · ` : ""}{getPortalLabel(user?.role)}</p>
            </div>
          </div>
          <div className="topbar-right">
            <button
              type="button"
              className="btn-soft"
              onClick={async () => {
                if (refreshing) return;
                setRefreshing(true);
                setRefreshKey((k) => k + 1);
                try {
                  await fetchNotifications();
                } finally {
                  setTimeout(() => setRefreshing(false), 450);
                }
              }}
              aria-label="Refresh page data"
              title="Refresh"
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <RefreshCw size={15} className={refreshing ? "ai-spin" : ""} />
              <span className="hide-xs">Refresh</span>
            </button>
            <div className="notif-wrap" style={{ position: "relative" }}>
              <button
                type="button"
                className="btn-soft notif-trigger-btn"
                onClick={() => {
                  const nextOpen = !notifOpen;
                  setNotifOpen(nextOpen);
                  if (nextOpen) {
                    api.getMyDevices().then((r) => setDeviceCount(r?.count || 0)).catch(() => {});
                  }
                }}
                aria-label="Notifications"
                style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <Bell size={16} />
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
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 10, paddingBottom: 8, borderBottom: "1px solid rgba(52,69,53,0.12)" }}>
                    {["admin", "coordinator", "teacher"].includes(user?.role) && (
                      <button
                        type="button"
                        className="btn-primary btn-full"
                        style={{ padding: "6px 10px", fontSize: 12 }}
                        onClick={() => {
                          setNotifOpen(false);
                          setAnnounceOpen(true);
                        }}
                      >
                        <i className="fa-solid fa-bullhorn" /> Send Push Announcement
                      </button>
                    )}
                    {(() => {
                      const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
                      const isIos = /iPad|iPhone|iPod/i.test(ua) || (typeof navigator !== "undefined" && navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
                      const isStandalone = typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true);
                      if (isIos && !isStandalone) {
                        return (
                          <span style={{ fontSize: 11.5, color: "#4a5d4c" }}>
                            On iPhone/iPad: tap <strong>Share → Add to Home Screen</strong> and open the installed app to enable push notifications.
                          </span>
                        );
                      }
                      if (notifPermission === "denied") {
                        return (
                          <span style={{ fontSize: 11.5, color: "#991b1b" }}>
                            Notifications blocked in browser settings. Allow notifications for this site to receive alerts.
                          </span>
                        );
                      }
                      if (pushActive) {
                        return (
                          <div style={{ display: "flex", gap: 6 }}>
                            <button
                              type="button"
                              className="btn-soft"
                              disabled={pushBusy}
                              style={{ flex: 1, padding: "5px 8px", fontSize: 11.5 }}
                              onClick={handleSendTestPush}
                            >
                              {pushBusy ? "Sending..." : "Test Push"}
                            </button>
                            <button
                              type="button"
                              className="btn-soft"
                              disabled={pushBusy}
                              style={{ padding: "5px 8px", fontSize: 11.5, color: "#991b1b" }}
                              onClick={disableBackgroundPush}
                            >
                              Disable
                            </button>
                          </div>
                        );
                      }
                      return (
                        <button
                          type="button"
                          className="btn-primary btn-full"
                          disabled={pushBusy}
                          style={{ padding: "6px 10px", fontSize: 12 }}
                          onClick={requestDesktopNotifications}
                        >
                          {pushBusy ? "Enabling..." : "Enable Push Notifications"}
                        </button>
                      );
                    })()}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11.5, color: "#4a5d4c", marginTop: 2 }}>
                      <span>Active devices: {deviceCount || (pushActive ? 1 : 0)}</span>
                      <button
                        type="button"
                        className="btn-soft"
                        style={{ padding: "2px 8px", fontSize: 11 }}
                        onClick={() => {
                          setSoundEnabled((prev) => {
                            const next = !prev;
                            try { localStorage.setItem("hillsinai_notif_sound", next ? "1" : "0"); } catch {}
                            return next;
                          });
                        }}
                      >
                        <i className={`fa-solid ${soundEnabled ? "fa-volume-high" : "fa-volume-xmark"}`} /> {soundEnabled ? "Sound On" : "Muted"}
                      </button>
                    </div>
                  </div>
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
              <Calendar size={14} />
              <span>{new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
            </div>
            <Link to="/updates" className="btn-soft">Official Updates</Link>
          </div>
        </header>

        <main className="dash-content">
          <section className="dash-panel is-active tab-panel">
            <PanelErrorBoundary key={`${currentTab}-${refreshKey}`} tabKey={currentTab}>
              {currentTab === "overview" && <OverviewPanel onNavigateTab={setActiveTab} showToast={showToast} />}
              {currentTab === "my-subjects" && <StudentSubjectsPanel showToast={showToast} />}
              {currentTab === "students" && <StudentsPanel showToast={showToast} />}
              {currentTab === "id-card-management" && <SroIdCardPanel showToast={showToast} />}
              {currentTab === "my-id-card" && <StudentIdCardPanel showToast={showToast} />}
              {currentTab === "staff" && <StaffPanel showToast={showToast} />}
              {currentTab === "attendance" && <AttendancePanel showToast={showToast} />}
              {currentTab === "timetable" && <TimetablePanel />}
              {currentTab === "calendar" && <CalendarPanel showToast={showToast} />}
              {currentTab === "meetings" && <MeetingsPanel showToast={showToast} />}
              {currentTab === "substitutions" && <SubstitutionsPanel showToast={showToast} onNavigateTab={setActiveTab} />}
              {currentTab === "live-classes" && <LiveClassesPanel showToast={showToast} />}
              {currentTab === "doubts" && <DoubtsPanel showToast={showToast} />}
              {currentTab === "performance" && <PerformancePanel showToast={showToast} />}
              {currentTab === "my-performance" && <StudentAnalyticsPanel showToast={showToast} />}
              {currentTab === "performance-analytics" && <TeacherAnalyticsPanel showToast={showToast} />}
              {currentTab === "assignments" && <AssignmentsPanel showToast={showToast} />}
              {currentTab === "materials" && <MaterialsPanel showToast={showToast} />}
              {currentTab === "student-flashcards" && <StudentFlashcardsPanel showToast={showToast} />}
              {currentTab === "flashcards" && <TeacherFlashcardsPanel showToast={showToast} />}
              {currentTab === "quizzes" && <QuizzesPanel showToast={showToast} />}
              {currentTab === "exams" && <ExamsPanel showToast={showToast} />}
              {currentTab === "module-tests" && <TeacherModuleTestsPanel showToast={showToast} />}
              {currentTab === "module-test" && <StudentModuleTestsPanel showToast={showToast} />}
              {currentTab === "module-test-monitoring" && <ModuleTestMonitorPanel showToast={showToast} />}
              {currentTab === "certificate-approval" && <CoordinatorCertificatesPanel />}
              {currentTab === "my-certificates" && <StudentCertificatesPanel />}
              {currentTab === "internship-placement" && user?.role === "coordinator" && <CoordinatorPlacementsPanel showToast={showToast} />}
              {currentTab === "internship-placement" && user?.role === "student" && <StudentPlacementsPanel showToast={showToast} />}
              {currentTab === "fees" && <FeesPanel showToast={showToast} />}
              {currentTab === "events" && <EventsPanel showToast={showToast} />}
              {currentTab === "gallery" && <GalleryPanel showToast={showToast} />}
              {currentTab === "teaching-log" && <TeachingLogsPanel showToast={showToast} />}
              {currentTab === "ai-study" && <StudentAiPanel showToast={showToast} />}
              {currentTab === "coding-playground" && <StudentCodingPlaygroundPanel showToast={showToast} />}
              {currentTab === "coding-lab" && <TeacherCodingLabPanel showToast={showToast} />}
              {currentTab === "ai-teaching" && <TeacherAiPanel showToast={showToast} />}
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

      <Modal open={announceOpen} title="Send Push Announcement" onClose={() => setAnnounceOpen(false)}>
        <form className="modal-form" onSubmit={handleSendAnnouncement}>
          <div>
            <label>Title</label>
            <input
              value={announceForm.title}
              onChange={(e) => setAnnounceForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="Important Class / Campus Announcement"
              required
            />
          </div>
          {user?.role !== "teacher" ? (
            <div className="modal-form-row">
              <div>
                <label>Audience</label>
                <select value={announceForm.audience} onChange={(e) => setAnnounceForm((p) => ({ ...p, audience: e.target.value }))}>
                  <option value="students">Students Only</option>
                  <option value="teachers">Teachers Only</option>
                  <option value="all">All Students & Teachers</option>
                </select>
              </div>
              <div>
                <label>Year</label>
                <select value={announceForm.year} onChange={(e) => setAnnounceForm((p) => ({ ...p, year: e.target.value }))}>
                  <option value="all">All Years</option>
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="modal-form-row">
              <div>
                <label>Target Year</label>
                <select value={announceForm.year} onChange={(e) => setAnnounceForm((p) => ({ ...p, year: e.target.value }))}>
                  {(user?.years?.length ? user.years : ["1st Year"]).map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>Subject</label>
                <select value={announceForm.subject} onChange={(e) => setAnnounceForm((p) => ({ ...p, subject: e.target.value }))}>
                  <option value="">All My Subjects</option>
                  {(user?.subjects || []).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
          <div>
            <label>Open Section on Click</label>
            <select value={announceForm.linkTab} onChange={(e) => setAnnounceForm((p) => ({ ...p, linkTab: e.target.value }))}>
              <option value="overview">Dashboard Overview</option>
              <option value="assignments">Assignments</option>
              <option value="materials">Study Materials</option>
              <option value="quizzes">Quizzes & Tests</option>
              <option value="live-classes">Live Classes</option>
              <option value="events">Events & Notices</option>
            </select>
          </div>
          <div>
            <label>Message</label>
            <textarea
              rows={3}
              value={announceForm.message}
              onChange={(e) => setAnnounceForm((p) => ({ ...p, message: e.target.value }))}
              placeholder="Write your announcement..."
              required
            />
          </div>
          <button type="submit" className="btn-primary btn-full" disabled={announcing}>
            {announcing ? "Sending..." : "Send Notification"}
          </button>
        </form>
      </Modal>

      <Modal open={profileOpen} title="My Profile & Campus Account" onClose={() => setProfileOpen(false)}>
        <div className="profile-modal-body">
          <div className="profile-modal-head">
            <div className="profile-modal-avatar">{initials}</div>
            <div>
              <h3>{user?.name}</h3>
              <p>{getPortalLabel(user?.role)} · {user?.campusId || user?.studentId || "Campus Member"}</p>
            </div>
          </div>
          <div className="profile-modal-grid">
            <div className="profile-detail-item"><span>Role</span><strong>{user?.role?.toUpperCase()}</strong></div>
            <div className="profile-detail-item"><span>Campus ID</span><strong>{user?.campusId || user?.studentId || "—"}</strong></div>
            {user?.email && <div className="profile-detail-item"><span>Email</span><strong>{user.email}</strong></div>}
            {Array.isArray(user?.years) && user.years.length > 0 && (
              <div className="profile-detail-item"><span>Academic Year(s)</span><strong>{user.years.join(", ")}</strong></div>
            )}
            {Array.isArray(user?.subjects) && user.subjects.length > 0 && (
              <div className="profile-detail-item"><span>Subjects</span><strong>{user.subjects.join(", ")}</strong></div>
            )}
            <div className="profile-detail-item"><span>Push Devices</span><strong>{deviceCount || (pushActive ? 1 : 0)} Active</strong></div>
          </div>
          {user?.role === "teacher" && (
            <button
              type="button"
              className="btn-primary btn-full"
              onClick={() => {
                setProfileOpen(false);
                setActiveTab("teacher-profile");
              }}
            >
              Open Full Teacher Profile &amp; Attendance Graph
            </button>
          )}
        </div>
      </Modal>

      <ToastContainer toasts={toasts} />
    </div>
  );
}
