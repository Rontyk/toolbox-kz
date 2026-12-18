import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { SUPPORT } from "../lib/format";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="modal" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Status({ error }: { error?: string }) {
  return error ? <p className="err">{error}</p> : <p className="muted">Загружаем…</p>;
}

export function Sum({ rows, total }: { rows: [string, ReactNode][]; total?: [string, ReactNode] }) {
  return (
    <dl className="sum">
      {rows.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      {total && (
        <div className="total">
          <dt>{total[0]}</dt>
          <dd>{total[1]}</dd>
        </div>
      )}
    </dl>
  );
}

export function Support() {
  return (
    <>
      <a href={`tel:${SUPPORT.phone.replace(/\s/g, "")}`}>{SUPPORT.phone}</a>, Telegram{" "}
      <a href={`https://t.me/${SUPPORT.telegram.slice(1)}`} target="_blank" rel="noopener">
        {SUPPORT.telegram}
      </a>
    </>
  );
}
