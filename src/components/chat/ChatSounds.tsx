import { useEffect } from "react";
import type { EventPayload, StreamChat } from "stream-chat";
import { LuVolume2, LuVolumeX } from "react-icons/lu";
import { pauseNotification, playNotification, primeSounds } from "./sounds";
import { useAppStore } from "../../state/appStore";

export function ChatSounds({ client }: { client: StreamChat }) {
  const enabled = useAppStore((state) => state.soundsEnabled);
  useEffect(() => {
    if (!enabled) {
      pauseNotification();
      return;
    }

    window.addEventListener("click", primeSounds, { once: true });
    const seen = new Set<string>();

    function play(event: EventPayload<"message.new" | "notification.message_new">) {
      const sender = event.message.user?.id;
      const id = event.message?.id;
      if (!sender || sender === client.userId || !id || seen.has(id) || event.message?.silent) return;
      if (event.cid && client.mutedChannels.some((mute) => mute.channel?.cid === event.cid)) return;
      seen.add(id);
      if (seen.size > 150) seen.delete(seen.values().next().value!);
      playNotification();
    }

    const subscriptions = [client.on("message.new", play), client.on("notification.message_new", play)];
    return () => {
      window.removeEventListener("click", primeSounds);
      subscriptions.forEach(({ unsubscribe }) => unsubscribe());
      pauseNotification();
    };
  }, [client, enabled]);

  return null;
}

export function SoundButton() {
  const enabled = useAppStore((state) => state.soundsEnabled);
  const toggle = useAppStore((state) => state.toggleSounds);
  const label = enabled ? "Silenciar sonidos" : "Activar sonidos";

  return (
    <button type="button" className="icon-button" aria-label={label} title={label} aria-pressed={enabled}
      onClick={() => { if (!enabled) primeSounds(); toggle(); }}>
      {enabled ? <LuVolume2 /> : <LuVolumeX />}
    </button>
  );
}
