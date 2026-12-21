import { useEffect, useState } from "react";

export default function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.sessionStorage.getItem("hillsinai_pwa_dismissed") === "1";
    } catch {
      return false;
    }
  });
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );
  const [isIosInstallEligible] = useState(() => {
    if (typeof window === "undefined" || typeof navigator === "undefined") return false;
    const ua = navigator.userAgent || "";
    const isIos = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isStandalone = window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
    return isIos && !isStandalone;
  });

  useEffect(() => {
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
    };

    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try {
      await deferredPrompt.userChoice;
    } catch {
      // ignore userChoice errors
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem("hillsinai_pwa_dismissed", "1");
    } catch {
      // ignore storage errors
    }
  };

  return (
    <>
      {isOffline && (
        <div
          role="status"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            zIndex: 999998,
            background: "#991b1b",
            color: "#ffffff",
            textAlign: "center",
            padding: "calc(8px + env(safe-area-inset-top)) 14px 8px",
            fontSize: 13,
            fontWeight: 600
          }}
        >
          You are offline. Some live LMS features require an internet connection.
        </div>
      )}

      {deferredPrompt && !dismissed && (
        <div
          style={{
            position: "fixed",
            bottom: "calc(16px + env(safe-area-inset-bottom))",
            right: 16,
            zIndex: 99990,
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "10px 14px",
            borderRadius: 14,
            background: "#1b261d",
            color: "#f6f8f4",
            border: "1.5px solid #91AA86",
            boxShadow: "0 14px 36px rgba(0,0,0,0.28)",
            maxWidth: "calc(100vw - 32px)"
          }}
        >
          <img
            src="/icons/icon-192.png"
            alt="Hillsinai LMS"
            style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0 }}
          />
          <div style={{ fontSize: 12.5, lineHeight: 1.3 }}>
            <strong style={{ display: "block" }}>Install Hillsinai LMS</strong>
            <span style={{ color: "#dfe9db" }}>Add app to your home screen</span>
          </div>
          <button
            type="button"
            onClick={handleInstall}
            style={{
              background: "#91AA86",
              color: "#1b261d",
              border: "none",
              borderRadius: 8,
              padding: "6px 12px",
              fontWeight: 700,
              fontSize: 12.5,
              cursor: "pointer"
            }}
          >
            Install
          </button>
          <button
            type="button"
            aria-label="Close install prompt"
            onClick={handleDismiss}
            style={{
              background: "transparent",
              color: "#dfe9db",
              border: "none",
              fontSize: 16,
              cursor: "pointer",
              padding: "2px 4px"
            }}
          >
            ×
          </button>
        </div>
      )}
      {!deferredPrompt && isIosInstallEligible && !dismissed && (
        <div
          style={{
            position: "fixed",
            bottom: "calc(16px + env(safe-area-inset-bottom))",
            right: 16,
            left: 16,
            zIndex: 99990,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            padding: "10px 14px",
            borderRadius: 14,
            background: "#1b261d",
            color: "#f6f8f4",
            border: "1.5px solid #91AA86",
            boxShadow: "0 14px 36px rgba(0,0,0,0.28)",
            maxWidth: 420,
            marginLeft: "auto"
          }}
        >
          <img
            src="/icons/apple-touch-icon.png"
            alt="Hillsinai LMS"
            style={{ width: 34, height: 34, borderRadius: 8, flexShrink: 0 }}
          />
          <div style={{ fontSize: 12.5, lineHeight: 1.35 }}>
            <strong style={{ display: "block" }}>Install Hillsinai LMS on iPhone</strong>
            <span style={{ color: "#dfe9db" }}>
              Tap <strong>Share</strong> (<i className="fa-solid fa-arrow-up-from-bracket" />) then <strong>Add to Home Screen</strong>
            </span>
          </div>
          <button
            type="button"
            aria-label="Close install prompt"
            onClick={handleDismiss}
            style={{
              background: "transparent",
              color: "#dfe9db",
              border: "none",
              fontSize: 18,
              cursor: "pointer",
              padding: "2px 6px",
              flexShrink: 0
            }}
          >
            ×
          </button>
        </div>
      )}
    </>
  );
}
