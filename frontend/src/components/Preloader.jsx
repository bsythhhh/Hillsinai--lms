import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

const PRELOADER_CSS = `
  #hillsinaiPreloader {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100dvh;
    z-index: 999999;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: radial-gradient(circle at 50% 35%, #ffffff 0%, #F6F8F4 55%, #DFE9DB 100%);
    color: #344535;
    overflow: hidden;
    transition: opacity 0.45s ease;
  }
  #hillsinaiPreloader.is-video-intro {
    padding: 16px;
    background: #ffffff;
  }
  #hillsinaiPreloader.is-leaving {
    opacity: 0;
    pointer-events: none;
  }
  .pl-video-crop {
    position: relative;
    width: min(460px, 86vw);
    max-height: 70dvh;
    margin: 0 auto;
    overflow: hidden;
    background: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    transform: translateY(-4vh);
  }
  .pl-video-crop::after {
    content: "";
    position: absolute;
    inset: -2px;
    border: 10px solid #ffffff;
    pointer-events: none;
    z-index: 2;
  }
  .pl-video-full {
    width: 100%;
    height: auto;
    display: block;
    object-fit: contain;
    background: #ffffff;
    border: none;
    outline: none;
    transform: scale(1.02);
  }
  .pl-aura {
    position: absolute;
    width: 440px;
    height: 440px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(145, 170, 134, 0.34) 0%, transparent 72%);
    filter: blur(26px);
    animation: plAuraPulse 2.8s ease-in-out infinite alternate;
    pointer-events: none;
  }
  .pl-crest {
    position: relative;
    width: 164px;
    height: 164px;
    display: grid;
    place-items: center;
    margin-bottom: 22px;
  }
  .pl-ripple {
    position: absolute;
    inset: 10px;
    border-radius: 50%;
    border: 1.5px solid rgba(145, 170, 134, 0.55);
    animation: plRippleOut 2.2s cubic-bezier(0.22, 1, 0.36, 1) infinite;
  }
  .pl-ripple-2 { animation-delay: 1.1s; }
  .pl-ring {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    border: 2.5px solid transparent;
  }
  .pl-ring-outer {
    border-top-color: #344535;
    border-right-color: rgba(145, 170, 134, 0.45);
    animation: plSpinCW 2s linear infinite;
  }
  .pl-ring-inner {
    inset: 13px;
    border-bottom-color: #91AA86;
    border-left-color: rgba(52, 69, 53, 0.35);
    animation: plSpinCCW 1.5s linear infinite;
  }
  .pl-logo-wrap {
    width: 104px;
    height: 104px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: linear-gradient(145deg, #243326 0%, #344535 100%);
    border: 2.5px solid #91AA86;
    box-shadow: 0 16px 38px rgba(52, 69, 53, 0.24);
  }
  .pl-logo-wrap img { width: 70px; height: 70px; object-fit: contain; }
  .pl-title {
    font-family: 'Cinzel', Georgia, serif;
    font-size: clamp(26px, 4vw, 38px);
    font-weight: 800;
    letter-spacing: 8px;
    color: #1b261d;
    text-align: center;
  }
  .pl-sub {
    margin-top: 6px;
    font-family: 'Poppins', sans-serif;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 3px;
    text-transform: uppercase;
    color: #5b7850;
    text-align: center;
  }
  .pl-sub span {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-style: italic;
    text-transform: none;
    color: #344535;
    font-size: 1.2em;
  }
  @keyframes plAuraPulse { 0% { transform: scale(0.92); opacity: 0.65; } 100% { transform: scale(1.14); opacity: 1; } }
  @keyframes plRippleOut { 0% { transform: scale(0.75); opacity: 0.75; } 100% { transform: scale(1.42); opacity: 0; } }
  @keyframes plSpinCW { to { transform: rotate(360deg); } }
  @keyframes plSpinCCW { to { transform: rotate(-360deg); } }

  @media (max-width: 768px) {
    .pl-video-crop { width: min(340px, 88vw); max-height: 70dvh; transform: translateY(-6vh); }
    .pl-aura { width: 300px; height: 300px; }
    .pl-crest { width: 124px; height: 124px; }
    .pl-logo-wrap { width: 80px; height: 80px; }
    .pl-logo-wrap img { width: 52px; height: 52px; }
    .pl-title { font-size: 24px; letter-spacing: 5px; }
  }
  @media (max-width: 480px) {
    .pl-aura { width: 220px; height: 220px; }
    .pl-crest { width: 102px; height: 102px; }
    .pl-logo-wrap { width: 64px; height: 64px; }
    .pl-logo-wrap img { width: 42px; height: 42px; }
    .pl-title { font-size: 20px; letter-spacing: 4px; }
    .pl-sub { font-size: 10px; letter-spacing: 1.8px; }
  }
`;

export default function Preloader() {
  const { pathname } = useLocation();
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);
  const [useVideoLoader, setUseVideoLoader] = useState(() => {
    if (typeof window === "undefined") return false;
    const navType = window.performance?.getEntriesByType?.("navigation")?.[0]?.type;
    if (navType === "reload") return false;
    return !window.sessionStorage?.getItem("hillsinai_intro_seen");
  });
  const initialPathRef = useRef(pathname);
  const hasLeftInitialRef = useRef(false);
  const videoRef = useRef(null);
  const finishedRef = useRef(false);

  const finishLoader = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setLeaving(true);
    setTimeout(() => {
      setGone(true);
      if (typeof window !== "undefined") {
        window.__hillsinaiPreloaderActive = false;
        window.dispatchEvent(new Event("hillsinai:preloader-done"));
      }
    }, 450);
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.__hillsinaiPreloaderActive = true;
    }
    if (pathname !== initialPathRef.current) {
      hasLeftInitialRef.current = true;
    }

    const navType = typeof window !== "undefined" ? window.performance?.getEntriesByType?.("navigation")?.[0]?.type : "";
    const alreadySeen = typeof window !== "undefined" ? Boolean(window.sessionStorage?.getItem("hillsinai_intro_seen")) : false;
    const showVideo = !hasLeftInitialRef.current && navType !== "reload" && !alreadySeen;

    if (showVideo && typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem("hillsinai_intro_seen", "1");
      } catch {
        // ignore storage errors
      }
    }

    finishedRef.current = false;
    setUseVideoLoader(showVideo);
    setGone(false);
    setLeaving(false);

    if (showVideo && videoRef.current) {
      const vid = videoRef.current;
      vid.muted = true;
      vid.defaultMuted = true;
      vid.currentTime = 0;
      vid.play().catch(() => {});
    }

    const fallbackDelay = showVideo ? 5000 : 550;
    const t1 = setTimeout(finishLoader, fallbackDelay);
    return () => clearTimeout(t1);
  }, [pathname]);

  if (gone) return null;

  return (
    <>
      <style>{PRELOADER_CSS}</style>
      <div
        id="hillsinaiPreloader"
        className={`${useVideoLoader ? "is-video-intro " : ""}${leaving ? "is-leaving" : ""}`}
        role="status"
        aria-label="Loading Hillsinai"
      >
        {useVideoLoader ? (
          <div className="pl-video-crop">
            <video
              ref={videoRef}
              className="pl-video-full"
              src="/videos/hillsinai-preloader.mp4"
              autoPlay
              muted
              playsInline
              preload="auto"
              onEnded={finishLoader}
              onError={finishLoader}
            />
          </div>
        ) : (
          <>
            <div className="pl-aura" aria-hidden="true" />
            <div className="pl-crest">
              <div className="pl-ripple" aria-hidden="true" />
              <div className="pl-ripple pl-ripple-2" aria-hidden="true" />
              <div className="pl-ring pl-ring-outer" aria-hidden="true" />
              <div className="pl-ring pl-ring-inner" aria-hidden="true" />
              <div className="pl-logo-wrap">
                <img src="/images/logo.png" alt="Hillsinai Logo" />
              </div>
            </div>
            <div className="pl-title">HILLSINAI</div>
            <div className="pl-sub">Center <span>Of</span> Excellence</div>
          </>
        )}
      </div>
    </>
  );
}
