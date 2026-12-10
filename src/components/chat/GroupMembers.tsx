import { useState } from "react";
import { LuMessageCircle } from "react-icons/lu";
import type { ChannelMemberResponse } from "stream-chat";
import { ListItemLayout, useChatContext, useWorkspaceNavigation } from "stream-chat-react";
import {
  ChannelMemberDetail, ChannelMembersAddView, ChannelMembersBrowseView, DefaultHeaderActions,
  SectionNavigatorHeader, defaultChannelMemberActionSet, defaultChannelMembersHeaderActionSet,
  useChannelMemberActionContext, type ChannelMembersModeController, type SectionNavigatorSectionContentProps,
} from "stream-chat-react/channel-detail";

// Stream's default profile action opens the DM using the surrounding channel's type.
function DirectMessageAction() {
  const { client, channelManager } = useChatContext();
  const { targetUserId } = useChannelMemberActionContext();
  const { openChannel } = useWorkspaceNavigation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function open() {
    if (!client.userId || !targetUserId || busy) return;
    setBusy(true);
    setError("");
    try {
      const members = [client.userId, targetUserId].map((user_id) => ({ user_id }));
      const channel = await client.channel("messaging", { members }).watch({ presence: true });
      channelManager.ingestChannel(channel);
      openChannel(channel);
    } catch {
      setError("No se pudo abrir la conversación privada.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ListItemLayout LeadingIcon={LuMessageCircle} RootElement="button" title="Enviar mensaje privado"
        rootProps={{ type: "button", disabled: busy, onClick: () => void open() }} />
      {error && <p className="error-text" role="alert">{error}</p>}
    </>
  );
}

const memberActions = defaultChannelMemberActionSet.map((action) => (
  action.type === "sendMessage" ? { ...action, Component: DirectMessageAction } : action
));

export function GroupMembers({ layout }: SectionNavigatorSectionContentProps) {
  const [member, setMember] = useState<ChannelMemberResponse>();
  const [mode, setMode] = useState<ChannelMembersModeController["mode"]>("browse");
  const controller = { mode, setMode };

  if (member) {
    return <ChannelMemberDetail layout={layout} member={member} channelMemberActionSet={memberActions}
      onBack={() => setMember(undefined)} />;
  }

  return (
    <div className="str-chat__channel-detail__channel-members-view">
      <SectionNavigatorHeader
        title={mode === "add" ? "Añadir participantes" : "Participantes"}
        goBack={mode === "add" ? () => setMode("browse") : undefined}
      />
      {mode === "browse" && <div className="group-member-actions">
        <DefaultHeaderActions headerActionSet={defaultChannelMembersHeaderActionSet} modeController={controller} />
      </div>}
      {mode === "add"
        ? <ChannelMembersAddView modeController={controller} />
        : <ChannelMembersBrowseView onMemberSelect={setMember} />}
    </div>
  );
}
