import { useEffect, useState } from 'react';
import { NOTICE_EVENT_NAME, type Notice } from '../storage';

interface Item extends Notice {
  id: number;
}

export function Toasts() {
  const [items, setItems] = useState<Item[]>([]);

  useEffect(() => {
    let counter = 0;
    const onNotice = (e: Event) => {
      const detail = (e as CustomEvent<Notice>).detail;
      const id = ++counter;
      setItems((cur) => [...cur.slice(-2), { ...detail, id }]);
      // Information fades on its own (longer when it carries a link); errors wait to be dismissed.
      if (detail.kind !== 'error') window.setTimeout(() => setItems((cur) => cur.filter((i) => i.id !== id)), detail.link ? 10000 : 6500);
    };
    window.addEventListener(NOTICE_EVENT_NAME, onNotice);
    return () => window.removeEventListener(NOTICE_EVENT_NAME, onNotice);
  }, []);

  const dismiss = (id: number) => setItems((cur) => cur.filter((i) => i.id !== id));

  return (
    <div className="toasts" role="region" aria-label="Notices" aria-live="polite">
      {items.map((i) => (
        <div key={i.id} className={`toast toast--${i.kind}`} role={i.kind === 'error' ? 'alert' : 'status'}>
          <span>
            {i.message}
            {i.link && (
              <>
                {' '}
                <a className="toast__link" href={i.link.href} onClick={() => dismiss(i.id)}>{i.link.label}</a>
              </>
            )}
          </span>
          <button type="button" onClick={() => dismiss(i.id)} aria-label="Dismiss notice">
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
