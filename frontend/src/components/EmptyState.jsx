import { Inbox } from "lucide-react";

export default function EmptyState({ icon: Icon = Inbox, title = "Nothing here yet", description = "", action = null }) {
  return (
    <div className="empty-state-box">
      <div className="empty-state-icon">
        <Icon size={24} strokeWidth={1.8} />
      </div>
      <h4>{title}</h4>
      {description && <p>{description}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}
