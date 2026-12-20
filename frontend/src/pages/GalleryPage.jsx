import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, resolveMediaUrl } from "../services/api";
import "../styles/gallery.css";

const GALLERY_PHOTOS = [
  { num: "01", src: "/gimg/g1.jpeg", alt: "Hillsinai leadership and guests gathering", label: "Campus Moment 01" },
  { num: "02", src: "/gimg/g2.jpeg", alt: "Visionary Talk session at Hillsinai", label: "Campus Moment 02" },
  { num: "03", src: "/gimg/g3.jpeg", alt: "Hillsinai students at track sprint start", label: "Campus Moment 03" },
  { num: "04", src: "/gimg/g4.jpeg", alt: "Think Tank Summer Camp keynote speaker", label: "Campus Moment 04" },
  { num: "05", src: "/gimg/g5.jpeg", alt: "Brand Bash 2026 hackathon collaboration", label: "Campus Moment 05" },
  { num: "06", src: "/gimg/g6.jpeg", alt: "Republic Day Celebration address at Hillsinai Campus", label: "Campus Moment 06" },
  { num: "07", src: "/gimg/g7.jpeg", alt: "Think Tank Summer Camp evening courtyard session", label: "Campus Moment 07" },
  { num: "08", src: "/gimg/g8.jpeg", alt: "Students collaborating at campus workshop table", label: "Campus Moment 08" },
  { num: "09", src: "/gimg/g9.jpeg", alt: "Campus life and evening gathering", label: "Campus Moment 09" },
  { num: "10", src: "/gimg/g10.jpeg", alt: "Student team activity at Hillsinai", label: "Campus Moment 10" },
  { num: "11", src: "/gimg/g11.jpeg", alt: "Academic workshop and mentoring", label: "Campus Moment 11" },
  { num: "12", src: "/gimg/g12.jpeg", alt: "Hillsinai campus celebration", label: "Campus Moment 12" }
];

export default function GalleryPage() {
  const stageRef = useRef(null);
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const prevRef = useRef(null);
  const nextRef = useRef(null);
  const [photos, setPhotos] = useState(GALLERY_PHOTOS);

  useEffect(() => {
    let mounted = true;
    api
      .getGalleryPhotos()
      .then((res) => {
        if (!mounted || !Array.isArray(res?.data) || !res.data.length) return;
        const uploaded = res.data.map((p, idx) => ({
          num: String(idx + 1).padStart(2, "0"),
          src: resolveMediaUrl(p.img),
          alt: p.alt || p.title || "Hillsinai Campus Photo",
          label: p.title || `Campus Moment ${idx + 1}`
        }));
        const shiftedDefaults = GALLERY_PHOTOS.map((item, idx) => ({
          ...item,
          num: String(uploaded.length + idx + 1).padStart(2, "0")
        }));
        setPhotos([...uploaded, ...shiftedDefaults]);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    const prevBtn = prevRef.current;
    const nextBtn = nextRef.current;
    if (!stage || !viewport || !track) return;

    const allCards = Array.from(track.children);
    const originalCount = photos.length;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let setWidth = 0;
    let cardStep = 0;
    let scrollX = 0;
    let velocityOffset = 0;
    let isHovered = false;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartScroll = 0;
    let lastPointerX = 0;
    let lastPointerTime = 0;
    let rafId = 0;

    const BASE_SPEED = prefersReducedMotion ? 0 : 48;
    let currentSpeed = BASE_SPEED;
    let lastTime = performance.now();

    function wrapScroll() {
      if (setWidth <= 0) return;
      scrollX = (((scrollX % setWidth) + setWidth) % setWidth) + setWidth;
    }

    function measure() {
      const firstOriginal = allCards[0];
      const firstClone = allCards[originalCount];
      if (!firstOriginal || !firstClone) return;
      setWidth = firstClone.offsetLeft - firstOriginal.offsetLeft;
      cardStep = setWidth / originalCount;
      if (scrollX === 0 && setWidth > 0) {
        const firstCardCenter = firstOriginal.offsetLeft + firstOriginal.offsetWidth / 2;
        const viewportCenter = viewport.clientWidth / 2;
        scrollX = setWidth + firstCardCenter - viewportCenter;
        wrapScroll();
      }
    }

    function updateCards() {
      const viewportCenter = viewport.clientWidth / 2;
      const influenceRadius = Math.max(260, cardStep * 1.45);
      let closestCard = null;
      let closestDist = Infinity;

      for (let i = 0; i < allCards.length; i++) {
        const card = allCards[i];
        const cardCenter = card.offsetLeft + card.offsetWidth / 2 - scrollX;
        const dist = Math.abs(cardCenter - viewportCenter);
        if (dist < closestDist) {
          closestDist = dist;
          closestCard = card;
        }
        const norm = Math.min(1, dist / influenceRadius);
        const smooth = Math.cos(norm * Math.PI * 0.5);
        const scale = 0.86 + smooth * 0.22;
        const liftY = (1 - smooth) * 14 - smooth * 8;
        const opacity = 0.48 + smooth * 0.52;
        card.style.transform = `translate3d(0, ${liftY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        card.style.opacity = opacity.toFixed(3);
        card.style.zIndex = Math.round(smooth * 10);
      }

      allCards.forEach((c) => c.classList.toggle("is-center", c === closestCard));
      track.style.transform = `translate3d(${-scrollX}px, 0, 0)`;
    }

    function animate(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const targetSpeed = isHovered || isDragging ? 0 : BASE_SPEED;
      currentSpeed += (targetSpeed - currentSpeed) * 0.08;
      scrollX += (currentSpeed + velocityOffset) * dt;
      velocityOffset *= 0.92;
      if (Math.abs(velocityOffset) < 0.2) velocityOffset = 0;
      wrapScroll();
      updateCards();
      rafId = requestAnimationFrame(animate);
    }

    const onResize = () => measure();
    const onEnter = () => { isHovered = true; };
    const onLeave = () => { isHovered = false; };
    const onPointerDown = (e) => {
      isDragging = true;
      dragStartX = e.clientX;
      dragStartScroll = scrollX;
      lastPointerX = e.clientX;
      lastPointerTime = performance.now();
      viewport.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e) => {
      if (!isDragging) return;
      scrollX = dragStartScroll - (e.clientX - dragStartX);
      const now = performance.now();
      const dt = Math.max(8, now - lastPointerTime);
      velocityOffset = ((lastPointerX - e.clientX) / dt) * 320;
      lastPointerX = e.clientX;
      lastPointerTime = now;
      wrapScroll();
    };
    const onPointerUp = () => { isDragging = false; };
    const onPrev = () => { velocityOffset -= Math.max(420, cardStep * 1.4); };
    const onNext = () => { velocityOffset += Math.max(420, cardStep * 1.4); };

    measure();
    window.addEventListener("resize", onResize);
    stage.addEventListener("mouseenter", onEnter);
    stage.addEventListener("mouseleave", onLeave);
    viewport.addEventListener("pointerdown", onPointerDown);
    viewport.addEventListener("pointermove", onPointerMove);
    viewport.addEventListener("pointerup", onPointerUp);
    viewport.addEventListener("pointercancel", onPointerUp);
    prevBtn?.addEventListener("click", onPrev);
    nextBtn?.addEventListener("click", onNext);
    document.querySelectorAll(".orbit-gallery .reveal").forEach((el) => el.classList.add("is-visible"));

    rafId = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      stage.removeEventListener("mouseenter", onEnter);
      stage.removeEventListener("mouseleave", onLeave);
      viewport.removeEventListener("pointerdown", onPointerDown);
      viewport.removeEventListener("pointermove", onPointerMove);
      viewport.removeEventListener("pointerup", onPointerUp);
      viewport.removeEventListener("pointercancel", onPointerUp);
      prevBtn?.removeEventListener("click", onPrev);
      nextBtn?.removeEventListener("click", onNext);
    };
  }, [photos]);

  return (
    <section className="orbit-gallery" id="gallery" aria-label="Campus in Orbit Gallery">
      <div className="gallery-bg-pattern" aria-hidden="true" />
      <div className="gallery-wrapper" style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <Link to="/" style={{ fontWeight: 700, color: "#344535" }}><i className="fa-solid fa-arrow-left" /> Back to Home</Link>
          <div style={{ display: "flex", gap: 14, fontWeight: 600, fontSize: 14 }}>
            <Link to="/about" style={{ color: "#344535" }}>About</Link>
            <Link to="/courses" style={{ color: "#344535" }}>Courses</Link>
            <Link to="/portal" style={{ color: "#344535" }}>Portal Login</Link>
          </div>
        </div>
      </div>

      <div className="gallery-wrapper">
        <header className="gallery-heading reveal">
          <div className="eyebrow-row"><span className="eyebrow-badge">08</span><span className="eyebrow">CAMPUS IN ORBIT</span></div>
          <h1>A year of Hillsinai, <span className="heading-break"><em className="orbit-float-word">in orbit<span>.</span></em></span></h1>
        </header>
      </div>

      <div className="orbit-stage reveal reveal-delay-1" id="orbitStage" ref={stageRef}>
        <button type="button" className="orbit-nav orbit-nav--prev" ref={prevRef} aria-label="Previous"><i className="fa-solid fa-chevron-left" /></button>
        <div className="orbit-viewport" ref={viewportRef} tabIndex={0}>
          <div className="orbit-track" ref={trackRef}>
            {[0, 1, 2, 3].map((copy) =>
              photos.map((photo) => (
                <article key={`${copy}-${photo.num}-${photo.src}`} className="orbit-card" aria-hidden={copy > 0 ? "true" : undefined}>
                  <div className="orbit-card-inner">
                    <img src={photo.src} alt={photo.alt} className="orbit-photo" draggable={false} />
                    <div className="orbit-placeholder"><span className="placeholder-num">{photo.num}</span><strong>{photo.label}</strong></div>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
        <button type="button" className="orbit-nav orbit-nav--next" ref={nextRef} aria-label="Next"><i className="fa-solid fa-chevron-right" /></button>
      </div>

      <div className="gallery-wrapper">
        <p className="orbit-controls-hint reveal reveal-delay-2">Hover to pause · Drag or use arrows to glide</p>
      </div>
    </section>
  );
}
