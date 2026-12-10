import { useState, type FormEvent } from "react";
import type { User } from "firebase/auth";
import { Avatar } from "stream-chat-react";
import { LuImagePlus } from "react-icons/lu";
import { sessionRequest } from "../../sessionApi";
import { ChatDialog } from "./ChatDialog";

export function Profile({
  user, name, image, uploadEnabled, close, onAvatarChange,
}: {
  user: User; name: string; image?: string; uploadEnabled: boolean;
  close: () => void; onAvatarChange: (url: string) => void;
}) {
  const [photo, setPhoto] = useState<File>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!photo || busy) return;
    setError("");
    if (photo.size > 2 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(photo.type)) {
      setError("Elige una imagen JPG, PNG o WebP de hasta 2 MB.");
      return;
    }

    setBusy(true);
    try {
      const { image } = await sessionRequest<{ image: string }>(user, "/api/avatar", { image: photo });
      onAvatarChange(image);
      close();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudo cambiar la foto.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ChatDialog title="Tu perfil" close={close}>
      <div className="profile-summary">
        <Avatar size="2xl" imageUrl={image} userName={name} />
        <div><strong>{name}</strong><small>{user.email}</small></div>
      </div>
      {uploadEnabled && <form className="dialog-form" onSubmit={(event) => void upload(event)}>
        <label>Nueva foto de perfil
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPhoto(event.target.files?.[0])} />
        </label>
        <small className="muted">JPG, PNG o WebP · hasta 2 MB</small>
        {error && <p className="error-text" role="alert">{error}</p>}
        <button className="primary-button" type="submit" disabled={!photo || busy}>
          <LuImagePlus aria-hidden="true" /> {busy ? "Guardando…" : "Guardar foto"}
        </button>
      </form>}
    </ChatDialog>
  );
}
