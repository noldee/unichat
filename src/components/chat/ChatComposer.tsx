import { MessageComposer, type CustomAudioRecordingConfig } from "stream-chat-react";
import { encodeToMp3 } from "stream-chat-react/mp3-encoder";

const supportsRecording = typeof MediaRecorder !== "undefined";
const recordingConfig: CustomAudioRecordingConfig = {
  ...(supportsRecording && !MediaRecorder.isTypeSupported("audio/webm") && MediaRecorder.isTypeSupported("audio/mp4")
    ? { mediaRecorderConfig: { mimeType: "audio/mp4" } }
    : {}),
  transcoderConfig: {
    sampleRate: 24_000,
    encoder: async (file, sampleRate) => {
      const mp3 = await encodeToMp3(file, sampleRate);
      // Use a standard MIME type for Stream's exact-match upload restrictions and the player.
      return mp3.slice(0, mp3.size, "audio/mpeg");
    },
  },
};

function recordingName(mimeType: string) {
  const extension = mimeType.startsWith("audio/mp4") ? "m4a" : "mp3";
  return `nota-de-voz-${Date.now()}.${extension}`;
}

export function ChatComposer({ inThread = false }: { inThread?: boolean }) {
  return (
    <MessageComposer
      audioRecordingEnabled={supportsRecording}
      audioRecordingConfig={recordingConfig}
      generateRecordingTitle={recordingName}
      asyncMessagesMultiSendEnabled
      additionalTextareaProps={{ placeholder: inThread ? "Escribe una respuesta…" : "Escribe un mensaje…" }}
    />
  );
}
