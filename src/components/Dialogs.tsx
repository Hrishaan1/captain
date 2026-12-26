import { useEffect, useId, useRef } from 'react';
import type { ToastTone } from '../types';
import { IconCheck } from './icons';
import { useBodyLock } from '../lib/useBodyLock';

interface ConfirmDialogProps {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'default',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const bodyId = useId();
  const confirmRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  useBodyLock(true);

  useEffect(() => {
    if (tone === 'danger') cancelRef.current?.focus();
    else confirmRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancelRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tone]);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
      >
        <span className="confirm-dialog__eyebrow">CAPTAIN · CONFIRM</span>
        <h2 id={titleId}>{title}</h2>
        <p id={bodyId}>{body}</p>
        <div className="confirm-dialog__actions">
          <button type="button" className="btn btn--ghost btn--sm" ref={cancelRef} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn btn--sm ${tone === 'danger' ? 'btn--danger' : 'btn--ink'}`}
            ref={confirmRef}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface CopyDialogProps {
  text: string;
  onClose: () => void;
}

/** Shown only when the browser blocks both the clipboard and the share sheet. */
export function CopyDialog({ text, onClose }: CopyDialogProps) {
  const titleId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useBodyLock(true);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.focus();
      textarea.select();
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="confirm-dialog confirm-dialog--copy" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <span className="confirm-dialog__eyebrow">CAPTAIN · COPY</span>
        <h2 id={titleId}>COPY THE DRAW</h2>
        <p>Your browser blocked the clipboard. The draw is selected below. Copy it with your keyboard.</p>
        <textarea
          ref={textareaRef}
          className="copy-dialog__text"
          readOnly
          value={text}
          rows={9}
          aria-label="Team draw as plain text"
        />
        <div className="confirm-dialog__actions">
          <button type="button" className="btn btn--ink btn--sm" onClick={onClose}>
            DONE
          </button>
        </div>
      </div>
    </div>
  );
}

export interface ToastData {
  id: number;
  message: string;
  tone: ToastTone;
}

export function Toast({ toast }: { toast: ToastData | null }) {
  if (!toast) return null;
  return (
    <div className="toast-wrap" aria-live="polite" aria-atomic="true">
      <div className={`toast toast--${toast.tone}`} key={toast.id}>
        <span className="toast__icon" aria-hidden="true">
          {toast.tone === 'ok' ? (
            <IconCheck size={15} />
          ) : (
            <strong>{toast.tone === 'warn' ? '!' : 'i'}</strong>
          )}
        </span>
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
