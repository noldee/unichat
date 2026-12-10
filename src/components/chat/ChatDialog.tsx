import { useEffect, useId, useRef, type ReactNode } from "react";
import { LuX } from "react-icons/lu";

export function ChatDialog({
  title, close, children, className = "",
}: { title: string; close: () => void; children: ReactNode; className?: string }) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog className={`app-dialog ${className}`} ref={dialog} onCancel={(event) => { event.preventDefault(); close(); }} aria-labelledby={titleId}>
      <header className="dialog-header">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="icon-button" title="Cerrar" aria-label="Cerrar" onClick={close}><LuX /></button>
      </header>
      {children}
    </dialog>
  );
}
