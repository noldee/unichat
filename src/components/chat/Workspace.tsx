import { useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import { LuArrowLeft, LuInfo, LuLogOut, LuMessageCircle, LuSquarePen } from "react-icons/lu";
import { ChannelPaginator, type Channel as StreamChannel, type Thread as StreamThread } from "stream-chat";
import {
  Avatar, Channel, ChannelHeader, ChannelList, ChannelPlaceholder, DialogManagerProvider,
  MessageComposer, MessageList, Search, Thread, ThreadHeader, WorkspaceNavigationProvider,
  defaultWorkspaceNavigation, useChatContext, useStateStore, type WorkspaceNavigation,
} from "stream-chat-react";
import { ConversationDetails } from "./ConversationDetails";
import { Brand } from "../Brand";
import { ThemeButton } from "../ThemeButton";
import { NewChat } from "./NewChat";
import { Profile } from "./Profile";

const composerProps = { placeholder: "Escribe un mensaje…" };

export function Workspace({
  user, theme, toggleTheme, avatarUpload, logout,
}: {
  user: User; theme: "light" | "dark"; toggleTheme: () => void;
  avatarUpload: boolean; logout: () => Promise<void>;
}) {
  const { client, channelManager } = useChatContext();
  const [selection, setSelection] = useState<StreamChannel>();
  const [thread, setThread] = useState<StreamThread>();
  const [details, setDetails] = useState<boolean>();
  const [dialog, setDialog] = useState<"new" | "profile">();
  const [avatar, setAvatar] = useState<string>();
  const selectedState = useStateStore(selection?.state, ({ supersededBy }) => ({ supersededBy }));
  const candidate = selectedState?.supersededBy ?? selection;
  const channelState = useStateStore(candidate?.state, ({ pendingDisposal, data }) => ({
    pendingDisposal, cid: data?.cid,
  }));
  const channel = channelState?.pendingDisposal ? undefined : candidate;
  const channelId = channelState?.cid ?? channel?.cid;
  const activeThread = channel ? thread : undefined;

  const paginator = useMemo(() => new ChannelPaginator({
    id: "unichat-inbox",
    client,
    filters: { type: { $in: ["messaging", "team"] }, members: { $in: [user.uid] } },
    sort: [{ field: "last_message_at", direction: -1 }, { field: "updated_at", direction: -1 }],
    requestOptions: { state: true, presence: true, watch: true },
    paginatorOptions: { pageSize: 20 },
  }), [client, user.uid]);

  useEffect(() => {
    channelManager.insertPaginator({ paginator });
    return () => { channelManager.removePaginator(paginator); };
  }, [channelManager, paginator]);

  const navigation = useMemo<WorkspaceNavigation>(() => ({
    ...defaultWorkspaceNavigation,
    openChannels: channel ? [channel] : [],
    openThreads: activeThread ? [activeThread] : [],
    isChannelActive: (cid) => Boolean(cid && cid === channelId),
    isThreadActive: (id) => Boolean(id && id === activeThread?.id),
    isThreadDismissable: () => Boolean(activeThread),
    openChannel: (next) => { setSelection(next); setThread(undefined); },
    closeChannel: () => { setSelection(undefined); setThread(undefined); },
    openThread: (target) => {
      setThread("message" in target ? client.threads.ensure({
        channel: target.channel, parentMessage: target.message,
      }) : target);
    },
    closeThread: () => setThread(undefined),
  }), [activeThread, channel, channelId, client]);

  const displayName = client.user?.name || user.displayName || "Usuario";
  const displayImage = avatar ?? client.user?.image ?? user.photoURL ?? undefined;

  return (
    <WorkspaceNavigationProvider value={navigation}>
      <DialogManagerProvider id="unichat-workspace">
        <main className="workspace" data-channel={Boolean(channel)} data-details={details} data-thread={Boolean(activeThread)}>
          <aside className="inbox" aria-label="Conversaciones">
            <header className="inbox-brand">
              <Brand />
              <ThemeButton theme={theme} onClick={toggleTheme} />
            </header>
            <div className="inbox-tools">
              <div className="inbox-title">
                <h1>Conversaciones</h1>
                <button type="button" className="new-chat-button" title="Nueva conversación" aria-label="Nueva conversación" onClick={() => setDialog("new")}>
                  <LuSquarePen />
                </button>
              </div>
              <Search placeholder="Buscar chats, personas o mensajes" inputProps={{ autoComplete: "off" }} />
            </div>
            <div className="inbox-list">
              <ChannelList paginator={paginator} listboxProps={{ "aria-label": "Conversaciones" }} />
            </div>
            <footer className="inbox-footer">
              <button type="button" className="account-button" title="Ver tu perfil" onClick={() => setDialog("profile")}>
                <Avatar size="lg" imageUrl={displayImage} userName={displayName} />
                <span><strong>{displayName}</strong><small>Mi perfil</small></span>
              </button>
              <button type="button" className="icon-button" title="Cerrar sesión" aria-label="Cerrar sesión" onClick={() => void logout()}><LuLogOut /></button>
            </footer>
          </aside>

          <section className="conversation" aria-label="Mensajes">
            {channel ? (
              <Channel key={channelId} channel={channel}>
                <div className="conversation-header">
                  <button className="icon-button mobile-back" type="button" title="Volver a conversaciones" aria-label="Volver a conversaciones" onClick={() => navigation.closeChannel()}>
                    <LuArrowLeft />
                  </button>
                  <ChannelHeader />
                  <button type="button" className="icon-button details-toggle" title="Información de la conversación" aria-label="Información de la conversación" aria-controls="conversation-detail" onClick={() => {
                    const panel = document.getElementById("conversation-detail");
                    const visible = panel && getComputedStyle(panel).display !== "none";
                    setThread(undefined);
                    setDetails(Boolean(activeThread) || !visible);
                  }}><LuInfo /></button>
                </div>
                <MessageList />
                <MessageComposer additionalTextareaProps={composerProps} />
              </Channel>
            ) : (
              <ChannelPlaceholder className="empty-conversation">
                <span className="empty-icon"><LuMessageCircle aria-hidden="true" /></span>
                <h2>Elige una conversación</h2>
                <p>Selecciona un chat en la lista o inicia uno nuevo.</p>
                <button className="primary-button" type="button" onClick={() => setDialog("new")}>
                  <LuSquarePen aria-hidden="true" /> Nueva conversación
                </button>
              </ChannelPlaceholder>
            )}
          </section>

          {channel && (
            <aside className="conversation-detail" id="conversation-detail" aria-label={activeThread ? "Hilo" : "Información de la conversación"}>
              {activeThread ? (
                <Thread key={activeThread.id} thread={activeThread}>
                  <ThreadHeader />
                  <MessageList withDateSeparator={false} />
                  <MessageComposer additionalTextareaProps={{ placeholder: "Escribe una respuesta…" }} />
                </Thread>
              ) : (
                <ConversationDetails key={channelId} channel={channel} close={() => setDetails(false)} />
              )}
            </aside>
          )}

          {dialog === "new" && <NewChat close={() => setDialog(undefined)} openChannel={navigation.openChannel} />}
          {dialog === "profile" && <Profile close={() => setDialog(undefined)} user={user} name={displayName}
            image={displayImage} uploadEnabled={avatarUpload} onAvatarChange={setAvatar} />}
        </main>
      </DialogManagerProvider>
    </WorkspaceNavigationProvider>
  );
}
