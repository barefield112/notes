import type { ReactNode } from 'react';

export function Field({ label, hint, children, error }: { label: string; hint?: ReactNode; children: ReactNode; error?: string | null }) {
  return (
    <label className="m-field">
      <span className="m-label">{label}</span>
      {children}
      {hint && <span className="m-hint">{hint}</span>}
      {error && <span className="m-error">{error}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange(v: boolean): void; label: string; hint?: string }) {
  return (
    <label className="m-toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="m-switch" />
      <span>
        <span className="m-toggle-label">{label}</span>
        {hint && <span className="m-hint">{hint}</span>}
      </span>
    </label>
  );
}

export function TopBar({ title, onBack, actions }: { title: string; onBack?: () => void; actions?: ReactNode }) {
  return (
    <div className="m-topbar">
      {onBack ? (
        <button className="m-btn ghost" onClick={onBack}>
          ← Back
        </button>
      ) : (
        <span />
      )}
      <h1>{title}</h1>
      <div className="m-topbar-actions">{actions}</div>
    </div>
  );
}

export function Panel({ title, children, aside }: { title?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="m-panel">
      {(title || aside) && (
        <header>
          {title && <h2>{title}</h2>}
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}
