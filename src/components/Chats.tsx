import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { signOut, type User } from "firebase/auth";
import { ChannelSearchSource, MessageSearchSource, SearchController, StreamChat, UserSearchSource, chatLoggerSystem } from "stream-chat";
import { Chat, NotificationList, WithComponents } from "stream-chat-react";
import "stream-chat-react/css/index.css";
import "stream-chat-react/css/channel-detail.css";
import { auth, streamApiKey } from "../firebase";
import { sessionRequest } from "../sessionApi";
import { Brand } from "./Brand";
import { ThemeButton } from "./ThemeButton";
import { Workspace } from "./chat/Workspace";
import { chatI18n } from "./chat/chatI18n";

import { gifSearchEnabled } from "../giphy";
import { ChatSounds } from "./chat/ChatSounds";
import { GifComposerActions } from "./chat/GifComposerActions";

const VideoCalls = lazy(() => import("./chat/VideoCalls"));
const gifOverrides = { AdditionalMessageComposerActions: GifComposerActions };
chatLoggerSystem.configureLoggers({ default: { sink: () => undefined } });

type SessionFeatures = { avatarUpload: boolean; videoCallType?: string };
type Session = SessionFeatures & { client: StreamChat };

export default function Chats({
  user, theme, toggleTheme,
}: { user: User; theme: "light" | "dark"; toggleTheme: () => void }) {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!streamApiKey) return;
    const client = new StreamChat(streamApiKey);
    const controller = new AbortController();
    let features: SessionFeatures = { avatarUpload: false };

    void client.connectUser({ id: user.uid }, async () => {
      const result = await sessionRequest<SessionFeatures & { token: string }>(user, "/api/session", { signal: controller.signal });
      controller.signal.throwIfAborted();
      features = { avatarUpload: result.avatarUpload, videoCallType: result.videoCallType };
      return result.token;
    }).then(() => {
      if (!controller.signal.aborted) setSession({ client, ...features });
    }, (failure: unknown) => {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "No se pudo conectar con Stream.");
    });

    return () => {
      controller.abort();
      void client.disconnectUser().catch(() => undefined);
    };
  }, [user, attempt]);

  const client = session?.client;
  const searchController = useMemo(() => {
    if (!client) return;
    const filters = { type: { $in: ["messaging", "team"] }, members: { $in: [user.uid] } };
    return new SearchController({
      client,
      sources: [
        new ChannelSearchSource(client, { filters, searchOptions: { presence: true } }),
        new UserSearchSource(client, { filters: { id: { $ne: user.uid } }, searchOptions: { presence: true } }),
        new MessageSearchSource(client, {
          messageSearchChannelFilters: filters,
          channelQueryFilters: filters,
          channelQueryOptions: { presence: true },
        }),
      ],
    });
  }, [client, user.uid]);

  useEffect(() => {
    searchController?.registerSubscriptions();
    return () => searchController?.dispose();
  }, [searchController]);

  const [logoutError, setLogoutError] = useState("");
  async function logout() {
    if (!auth) return;
    setLogoutError("");
    try {
      await signOut(auth);
    } catch {
      setLogoutError("No se pudo cerrar sesión. Vuelve a intentarlo.");
    }
  }

  const problem = error || (!streamApiKey ? "Configura la clave pública de Stream para abrir el chat." : "");
  if (!session) {
    return (
      <main className="app-status">
        <Brand />
        {problem ? <p role="alert">{problem}</p> : <p role="status">Conectando con UniChat…</p>}
        {problem && <div className="status-buttons">
          {streamApiKey && <button className="primary-button" onClick={() => { setError(""); setAttempt(attempt + 1); }}>Reintentar</button>}
          <button className="secondary-button" onClick={() => void logout()}>Cerrar sesión</button>
        </div>}
        {logoutError && <p className="error-text" role="alert">{logoutError}</p>}
        <ThemeButton theme={theme} onClick={toggleTheme} />
      </main>
    );
  }

  return (
    <div className={`unichat str-chat str-chat__theme-${theme}`}>
      <Chat client={session.client} theme={`str-chat__theme-${theme}`} i18nInstance={chatI18n} searchController={searchController}>
        <WithComponents overrides={gifSearchEnabled ? gifOverrides : {}}>
          <Workspace user={user} theme={theme} toggleTheme={toggleTheme} avatarUpload={session.avatarUpload} logout={logout} />
        </WithComponents>
        <ChatSounds client={session.client} />
        {session.videoCallType && <Suspense fallback={null}>
          <VideoCalls user={user} videoCallType={session.videoCallType} />
        </Suspense>}
        {logoutError && <p className="floating-error" role="alert">{logoutError}</p>}
        <NotificationList />
      </Chat>
    </div>
  );
}
