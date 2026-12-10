import { useEffect } from "react";
import ringtoneUrl from "../../assets/llamada.mp3";
import notificationUrl from "../../assets/notification.mp3";
import { useAppStore } from "../../state/appStore";

let notification: HTMLAudioElement | undefined;
let ringtone: HTMLAudioElement | undefined;

function audioElements() {
  notification ??= new Audio(notificationUrl);
  ringtone ??= new Audio(ringtoneUrl);
  ringtone.loop = true;
  return { notification, ringtone };
}

export function primeSounds() {
  for (const audio of Object.values(audioElements())) {
    if (!audio.paused) continue;
    audio.volume = 0;
    void audio.play().then(() => {
      audio.pause();
      audio.currentTime = 0;
    }).catch(() => undefined).finally(() => { audio.volume = 1; });
  }
}

export function playNotification() {
  const audio = audioElements().notification;
  audio.currentTime = 0;
  void audio.play().catch(() => undefined);
}

export function pauseNotification() {
  notification?.pause();
}

export function useRingtone(ringing: boolean) {
  const enabled = useAppStore((state) => state.soundsEnabled);
  useEffect(() => {
    if (!ringing || !enabled) return;
    const audio = audioElements().ringtone;
    audio.currentTime = 0;
    void audio.play().catch(() => undefined);
    return () => { audio.pause(); audio.currentTime = 0; };
  }, [enabled, ringing]);
}
