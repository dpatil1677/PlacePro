import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { notificationsApi } from '../services/studentService';

const SEEN_KEY = 'pp_notifications_seen_at';

function timeAgo(date) {
  const mins = Math.round((Date.now() - new Date(date).getTime()) / 60000);
  if (mins < 60) return `${Math.max(mins, 1)}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(date).toLocaleDateString();
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [seenAt, setSeenAt] = useState(() => Number(localStorage.getItem(SEEN_KEY)) || 0);
  const boxRef = useRef(null);

  const load = () => {
    setError('');
    notificationsApi.get()
      .then((d) => setItems(d.notifications || []))
      .catch(() => setError('Could not load notifications.'));
  };

  useEffect(load, []);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const unread = (items || []).filter((n) => new Date(n.createdAt).getTime() > seenAt).length;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      load();
      const now = Date.now();
      localStorage.setItem(SEEN_KEY, String(now));
      // Keep the "new" highlight while the panel is open; clear the badge next time.
      setTimeout(() => setSeenAt(now), 0);
    }
  };

  return (
    <div className="notif-wrap" ref={boxRef}>
      <button
        className="header-icon-btn"
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
        aria-expanded={open}
        onClick={toggle}
      >
        <Bell size={18} />
        {unread > 0 && <span className="notif-badge">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="notif-panel" role="dialog" aria-label="Notifications">
          <div className="notif-panel-title">Notifications</div>
          {error && <div className="notif-empty">{error}</div>}
          {!error && items === null && <div className="notif-empty">Loading…</div>}
          {!error && items?.length === 0 && <div className="notif-empty">No notifications yet.</div>}
          {!error && items?.length > 0 && (
            <ul className="notif-list">
              {items.map((n) => (
                <li key={n.id} className="notif-item">
                  <div className="notif-item-title">{n.title}</div>
                  <div className="notif-item-msg">{n.message}</div>
                  <div className="notif-item-time">{timeAgo(n.createdAt)}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
