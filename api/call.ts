import { randomUUID } from "node:crypto";
import { StreamError } from "@stream-io/node-sdk";
import { authenticatedPost, HttpError, readJson } from "../server/http.ts";
import { streamAdmin } from "../server/services.ts";

const maxMembers = 25;
const ringTimeout = 30_000;
// Stream allows three additional seconds for a late answer to reach the coordinator.
const missedCallTimeout = ringTimeout + 3_000;
const privatePermissions = [
  "*", "create-call", "read-call", "join-call", "join-backstage", "join-ended-call", "end-call",
  "update-call", "update-call-settings", "update-call-member", "remove-call-member",
  "update-call-permissions", "kick-user", "block-users", "mute-users",
];

async function streamCallStep<T>(step: "lookup" | "type" | "create", operation: Promise<T>): Promise<T> {
  try {
    return await operation;
  } catch (error) {
    if (!(error instanceof StreamError)) throw error;

    // Provider messages and field values may contain user data.
    const status = error.metadata.responseCode;
    console.error("Stream rechazó una operación de llamada.", {
      step,
      status,
      code: error.code,
    });

    if (step === "type" && (status === 404 || error.code === 4)) {
      throw new HttpError(503, "Revisa que STREAM_VIDEO_CALL_TYPE sea el nombre de un tipo de llamada creado en esta aplicación de Stream Video.");
    }
    if (status === 401 || status === 403) {
      throw new HttpError(503, "Comprueba que Stream Video esté habilitado en la misma aplicación de Stream que usa el chat.");
    }

    const messages = {
      lookup: "Stream no pudo consultar a los participantes de este chat.",
      type: "Stream no pudo comprobar los permisos del tipo de llamada.",
      create: "Stream no pudo crear la llamada con este tipo. Revisa su configuración de audio, video y timbrado.",
    };
    throw new HttpError(502, messages[step]);
  }
}

export default authenticatedPost(async (request, user) => {
  const callType = process.env.STREAM_VIDEO_CALL_TYPE;
  if (!callType) throw new HttpError(503, "Las llamadas de Stream aún no están configuradas.");

  const { cid, video } = await readJson(request);
  if (typeof cid !== "string" || !/^(messaging|team):[\w!.-]{1,128}$/.test(cid) || typeof video !== "boolean") {
    throw new HttpError(400, "La conversación o el tipo de llamada no es válido.");
  }

  const stream = streamAdmin();
  const { channels } = await streamCallStep("lookup", stream.chat.queryChannels({
    filter_conditions: { cid, members: { $in: [user.uid] } },
    limit: 1,
    state: true,
    member_limit: maxMembers + 1,
    message_limit: 0,
  }));
  const conversation = channels[0];
  if (!conversation?.channel || conversation.channel.disabled || conversation.channel.deleted_at ||
      !conversation.members.some((member) => member.user_id === user.uid && !member.banned && !member.deleted_at)) {
    throw new HttpError(403, "Solo los participantes activos pueden iniciar llamadas.");
  }
  if (conversation.members.length > maxMembers || (conversation.channel?.member_count ?? 0) > maxMembers) {
    throw new HttpError(400, `Las llamadas admiten hasta ${maxMembers} participantes.`);
  }

  const members = conversation.members.flatMap((member) =>
    member.user_id && !member.banned && !member.deleted_at ? [{ user_id: member.user_id }] : []);
  if (members.length < 2) throw new HttpError(400, "Necesitas al menos otro participante para llamar.");

  const { grants } = await streamCallStep("type", stream.video.getCallType({ name: callType }));
  if (["user", "guest", "anonymous"].some((role) =>
    grants[role]?.some((permission) => privatePermissions.includes(permission))) ||
      !["read-call", "join-call", "send-audio", "send-video"].every((permission) => grants.call_member?.includes(permission))) {
    throw new HttpError(503, "El tipo de llamada en Stream debe estar restringido a sus participantes.");
  }

  const id = randomUUID();
  await streamCallStep("create", stream.video.call(callType, id).getOrCreate({
    data: {
      created_by_id: user.uid,
      members,
      custom: { unichat_video: video },
      settings_override: {
        lifecycle: { mode: "single_use" },
        audio: { default_device: "speaker", mic_default_on: true },
        video: { enabled: video, camera_default_on: video },
        ring: {
          auto_cancel_timeout_ms: ringTimeout,
          incoming_call_timeout_ms: ringTimeout,
          missed_call_timeout_ms: missedCallTimeout,
        },
      },
    },
  }));
  return { type: callType, id };
});
