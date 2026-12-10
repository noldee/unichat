import { useEffect, useRef, type ReactNode } from "react";
import { LuX } from "react-icons/lu";

export function ChatDialog({
  title, close, children,
}: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog className="app-dialog" ref={dialog} onCancel={(event) => { event.preventDefault(); close(); }} aria-labelledby="dialog-title">
      <header className="dialog-header">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" className="icon-button" title="Cerrar" aria-label="Cerrar" onClick={close}><LuX /></button>
      </header>
      {children}
    </dialog>
  );
}
