import { MessageComposer } from "stream-chat-react";

export function ChatComposer({ inThread = false }: { inThread?: boolean }) {
  return (
    <MessageComposer
      audioRecordingEnabled
      asyncMessagesMultiSendEnabled
      additionalTextareaProps={{ placeholder: inThread ? "Escribe una respuesta…" : "Escribe un mensaje…" }}
    />
  );
}
