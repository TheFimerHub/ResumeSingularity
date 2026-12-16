import { useEffect, useState } from 'react';
import { Icon } from './icons/index.jsx';
import './toast.css';

export function Toast({ notification, onDismiss }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const tone = notification?.tone ?? 'success';

  useEffect(() => {
    if (!notification || hovered || focused) return;
    const timer = setTimeout(onDismiss, tone === 'error' ? 8000 : 5000);
    return () => clearTimeout(timer);
  }, [notification, onDismiss, tone, hovered, focused]);

  function dismiss() {
    setHovered(false);
    setFocused(false);
    onDismiss();
  }

  return (
    <div className="ds-toast-region">
      <span className="ds-toast-announcement" role="status">{tone === 'success' ? notification?.message : ''}</span>
      <span className="ds-toast-announcement" role="alert">{tone === 'error' ? notification?.message : ''}</span>
      {notification && (
        <div className="ds-toast" data-tone={tone} onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
          <Icon name={tone === 'error' ? 'warning' : 'check'} />
          <span aria-hidden="true">{notification.message}</span>
          <button type="button" aria-label="Закрыть уведомление" onClick={dismiss}>
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
