import { createPortal } from "react-dom";

export default function Modal({ open, title, wide = false, onClose, children }) {
  if (!open) return null;

  return createPortal(
    <div
      className="dash-modal-backdrop is-open"
      role="dialog"
      aria-modal="true"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={`dash-modal ${wide ? "dash-modal-wide" : ""}`}>
        <div className="dash-modal-head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <div className="dash-modal-body">{children}</div>
      </div>
    </div>,
    document.body
  );
}
