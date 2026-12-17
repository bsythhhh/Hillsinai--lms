import { useEffect } from "react";

export default function AnimaticCursor() {
  useEffect(() => {
    const dot = document.getElementById("animCursorDot");
    const canUseCustomCursor =
      window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!dot || !canUseCustomCursor) return;

    let mouseX = -100;
    let mouseY = -100;
    let dotX = -100;
    let dotY = -100;
    let visible = false;
    let rafId = 0;

    const interactiveSelector =
      'a, button, select, [role="button"], .dept-card, .news-card, .gallery-card, .explore-btn, .filter-pill, .event-button, .submit-btn, .login, .nav-item, .btn-primary, .btn-soft';

    const onMouseMove = (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!visible) {
        visible = true;
        dotX = mouseX;
        dotY = mouseY;
        dot.classList.add("is-visible");
      }
      const hovering = Boolean(e.target && e.target.closest(interactiveSelector));
      dot.classList.toggle("is-hover", hovering);
    };

    const onMouseLeave = () => {
      visible = false;
      dot.classList.remove("is-visible");
    };

    const animateCursor = () => {
      dotX += (mouseX - dotX) * 0.35;
      dotY += (mouseY - dotY) * 0.35;
      dot.style.transform = `translate3d(${dotX.toFixed(2)}px, ${dotY.toFixed(2)}px, 0)`;
      rafId = requestAnimationFrame(animateCursor);
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    document.addEventListener("mouseleave", onMouseLeave);
    rafId = requestAnimationFrame(animateCursor);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseleave", onMouseLeave);
    };
  }, []);

  return <div className="anim-cursor-dot" id="animCursorDot" aria-hidden="true" />;
}
