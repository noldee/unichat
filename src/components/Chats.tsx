import { useEffect, useState } from "react";
import { signOut, type User } from "firebase/auth";
import { StreamChat, type Channel as StreamChannel } from "stream-chat";

import {
  Chat,
  Channel,
  ChannelHeader,
  MessageList,
  MessageComposer,
  useCreateChatClient,
} from "stream-chat-react";

import { auth } from "../firebase";
import { useAuth } from "../contexts/AuthContext";

const apiKey = import.meta.env.VITE_STREAM_API_KEY;

const StreamMessenger = ({ user }: { user: User }) => {
  const [channel, setChannel] = useState<StreamChannel>();
  const [error, setError] = useState("");

  const client = useCreateChatClient({
    apiKey,
    tokenOrProvider: StreamChat.getInstance(apiKey).devToken(user.uid),
    userData: {
      id: user.uid,
      name: user.displayName ?? "User",
      image: user.photoURL ?? undefined,
    },
  });

  useEffect(() => {
    if (!client) return;

    let cancelled = false;

    const initChannel = async () => {
      const newChannel = client.channel("messaging", `welcome-${user.uid}`, {
        members: [{ user_id: user.uid }],
        custom: {
          name: "Welcome to UniChat",
        },
      });

      await newChannel.watch();

      if (!cancelled) {
        setChannel(newChannel);
      }
    };

    initChannel().catch((error) => {
      console.error("Error initializing channel:", error);

      if (!cancelled) {
        setError("Unable to load chat");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [client, user.uid]);

  if (error) return <div>{error}</div>;

  if (!client || !channel) {
    return <div>Connecting to Stream Chat...</div>;
  }

  return (
    <Chat client={client}>
      <Channel channel={channel}>
        <ChannelHeader />
        <MessageList />
        <MessageComposer />
      </Channel>
    </Chat>
  );
};

const Chats = () => {
  const { user } = useAuth();

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  return (
    <div className="chats-page">
      <div className="nav-bar">
        <div className="logo-tab">UniChat Modern</div>

        <button className="logout-tab" onClick={handleLogout}>
          Logout
        </button>
      </div>

      <div className="chat-wrapper">
        {user && <StreamMessenger key={user.uid} user={user} />}
      </div>
    </div>
  );
};

export default Chats;
