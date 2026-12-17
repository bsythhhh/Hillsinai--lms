export default function ToastContainer({ toasts }) {
  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <i className={`fa-solid ${t.type === "error" ? "fa-circle-exclamation" : "fa-circle-check"}`} />
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
