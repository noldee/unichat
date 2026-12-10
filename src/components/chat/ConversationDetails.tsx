import { LuFiles, LuImage, LuInfo, LuPin, LuUsers, LuX } from "react-icons/lu";
import type { Channel } from "stream-chat";
import {
  ChannelDetail, ChannelDetailNavButton, defaultChannelDetailSections,
} from "stream-chat-react/channel-detail";
import { GroupMembers } from "./GroupMembers";

const labels = {
  "channel-info": { title: "Información", icon: LuInfo },
  "channel-members": { title: "Participantes", icon: LuUsers },
  "pinned-messages": { title: "Mensajes fijados", icon: LuPin },
  "channel-media": { title: "Fotos y videos", icon: LuImage },
  "channel-files": { title: "Archivos", icon: LuFiles },
};

const sections = defaultChannelDetailSections.map((section) => {
  const label = labels[section.id as keyof typeof labels];
  if (!label) return section;
  const NavButton: typeof section.NavButton = (props) => (
    <ChannelDetailNavButton {...props} title={label.title} LeadingIcon={label.icon} />
  );
  return { ...section, NavButton };
});

const groupSections = sections.map((section) => (
  section.id === "channel-members" ? { ...section, SectionContent: GroupMembers } : section
));

export function ConversationDetails({ channel, close }: { channel: Channel; close: () => void }) {
  return (
    <>
      <header className="details-header">
        <h2>Información del chat</h2>
        <button className="icon-button" type="button" aria-label="Cerrar información" onClick={close}><LuX /></button>
      </header>
      <ChannelDetail channel={channel} layout="inline" sections={channel.type === "team" ? groupSections : sections} />
    </>
  );
}
