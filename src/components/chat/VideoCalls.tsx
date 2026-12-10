import { useCallback, useEffect, useRef, useState } from "react";
import {
  CallingState, SpeakerLayout, StreamCall, StreamTheme, StreamVideo, StreamVideoClient,
  ToggleAudioPublishingButton, ToggleVideoPublishingButton, useCall, useCalls, useCallStateHooks,
} from "@stream-io/video-react-sdk";
import "@stream-io/video-react-sdk/dist/css/styles.css";
import { LuPhone, LuPhoneOff, LuVideo } from "react-icons/lu";
import { streamApiKey } from "../../firebase";
import { SessionRequestError, sessionRequest } from "../../sessionApi";
import { ChatDialog } from "./ChatDialog";
import { useRingtone } from "./sounds";
import { useAppStore } from "../../state/appStore";
import type { User } from "firebase/auth";

type VideoProps = { user: User; videoCallType: string };

function CallDuration({ startedAt }: { startedAt?: string }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!startedAt) return;
    const started = new Date(startedAt).getTime();
    if (!Number.isFinite(started)) return;
    const timer = setInterval(() => setSeconds(Math.max(0, Math.floor((Date.now() - started) / 1000))), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);

  return <time>{[Math.floor(seconds / 60), seconds % 60].map((value) => String(value).padStart(2, "0")).join(":")}</time>;
}

function CallDialog() {
  const call = useCall();
  const { useCallCallingState, useCallCreatedBy, useCallCustomData, useCallSession, useParticipantCount } = useCallStateHooks();
  const state = useCallCallingState();
  const caller = useCallCreatedBy();
  const custom = useCallCustomData();
  const session = useCallSession();
  const participants = useParticipantCount();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const ringing = state === CallingState.RINGING;
  const outgoing = Boolean(call?.isCreatedByMe);
  const video = custom.unichat_video === true;
  const joined = [CallingState.JOINED, CallingState.RECONNECTING, CallingState.MIGRATING, CallingState.OFFLINE].includes(state);
  useRingtone(ringing && !busy);

  if (!call || state === CallingState.LEFT || state === CallingState.IDLE || state === CallingState.UNKNOWN) return null;

  async function answer() {
    if (!call || busy) return;
    setBusy(true);
    setError("");
    try { await call.join(); }
    catch { setError("No se pudo conectar. Comprueba el micrófono, la cámara y tu conexión."); }
    finally { setBusy(false); }
  }

  async function leave() {
    if (!call || busy) return;
    setBusy(true);
    setError("");
    try {
      if (ringing) await call.leave({ reject: true, reason: outgoing ? "cancel" : "decline" });
      else await call.leave();
    } catch {
      setError("No se pudo cerrar la llamada. Vuelve a intentarlo.");
    } finally {
      setBusy(false);
    }
  }

  const title = video ? "Videollamada" : "Llamada de voz";
  let status = "Conectando…";
  if (ringing) status = outgoing ? "Llamando…" : `${caller?.name || "Un participante"} te está llamando`;
  else if (state === CallingState.RECONNECTING_FAILED) status = "Se perdió la conexión con la llamada.";
  else if (joined) status = state === CallingState.JOINED ? "En llamada" : "Reconectando…";

  return (
    <ChatDialog title={title} close={() => void leave()} className="call-dialog">
      <div className="flex items-center justify-between gap-3 pb-4" role="status">
        <strong>{status}</strong>
        {joined && <span className="muted">{participants} participante{participants === 1 ? "" : "s"} · <CallDuration startedAt={session?.started_at} /></span>}
      </div>
      {joined && <div className="call-layout"><SpeakerLayout /></div>}
      {error && <p className="error-text" role="alert">{error}</p>}
      <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
        {ringing && !outgoing && <button className="primary-button" type="button" disabled={busy} onClick={() => void answer()}>
          {video ? <LuVideo /> : <LuPhone />} Aceptar
        </button>}
        {joined && <ToggleAudioPublishingButton />}
        {joined && video && <ToggleVideoPublishingButton />}
        <button className="secondary-button call-end" type="button" disabled={busy} onClick={() => void leave()}>
          <LuPhoneOff /> {ringing ? (outgoing ? "Cancelar" : "Rechazar") : "Colgar"}
        </button>
      </div>
    </ChatDialog>
  );
}

function ConnectedVideo({ videoClient, videoCallType, user }: VideoProps & { videoClient: StreamVideoClient }) {
  const calls = useCalls();
  const active = calls.find((call) => call.type === videoCallType &&
    call.state.callingState !== CallingState.IDLE && call.state.callingState !== CallingState.LEFT);
  const starting = useRef(false);
  const requests = useRef<AbortController | null>(null);
  const [dialing, setDialing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => requests.current?.abort(), []);

  const startCall = useCallback(async (cid: string, video: boolean) => {
    if (active || starting.current) return;
    starting.current = true;
    const request = new AbortController();
    requests.current = request;
    setDialing(true);
    setError("");
    try {
      const result = await sessionRequest<{ type: string; id: string }>(user, "/api/call", {
        json: { cid, video }, signal: request.signal,
      });
      request.signal.throwIfAborted();
      const call = videoClient.call(result.type, result.id);
      await call.get({ ring: true, video });
    } catch (failure) {
      if (!request.signal.aborted) {
        setError(failure instanceof SessionRequestError ? failure.message : "No se pudo iniciar la llamada.");
      }
    } finally {
      starting.current = false;
      if (!request.signal.aborted) setDialing(false);
    }
  }, [active, user, videoClient]);

  useEffect(() => {
    const { setDial } = useAppStore.getState();
    setDial({ start: startCall, busy: dialing || Boolean(active) });
    return () => setDial(null);
  }, [active, dialing, startCall]);

  return (
    <>
      {error && <p className="floating-error" role="alert">{error}</p>}
      {active && <StreamCall call={active}><CallDialog key={active.cid} /></StreamCall>}
    </>
  );
}

export default function VideoCalls({ videoCallType, user }: VideoProps) {
  const [videoClient, setVideoClient] = useState<StreamVideoClient>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!streamApiKey) return;
    const controller = new AbortController();
    const client = new StreamVideoClient(streamApiKey, {
      logger: () => undefined,
      rejectCallWhenBusy: true,
      devicePersistence: { enabled: false },
    });
    const tokenProvider = () => sessionRequest<{ token: string }>(user, "/api/session", { signal: controller.signal })
      .then((session) => session.token);
    void client.connectUser({ id: user.uid }, tokenProvider).then(() => {
      if (!controller.signal.aborted) setVideoClient(client);
    }, () => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => {
      controller.abort();
      void client.disconnectUser().catch(() => undefined);
    };
  }, [user, attempt]);

  if (!videoClient) return error ? (
    <div className="floating-error" role="status">
      No se pudieron conectar las llamadas.{" "}
      <button className="secondary-button" type="button" onClick={() => { setError(false); setAttempt(attempt + 1); }}>Reintentar</button>
    </div>
  ) : null;

  return (
    <StreamVideo client={videoClient}>
      <StreamTheme>
        <ConnectedVideo user={user} videoClient={videoClient} videoCallType={videoCallType} />
      </StreamTheme>
    </StreamVideo>
  );
}
