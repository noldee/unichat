import { randomUUID } from "node:crypto";
import { StreamError } from "@stream-io/node-sdk";
import { authenticatedPost, HttpError, readJson } from "../server/http.ts";
import { streamAdmin } from "../server/services.ts";
import { videoPermissionIssues, videoTypeSettingsIssues } from "../server/videoPermissions.ts";

const maxMembers = 25;

async function streamCallStep<T>(step: "lookup" | "type" | "create", operation: Promise<T>): Promise<T> {
  try {
    return await operation;
  } catch (error) {
    if (!(error instanceof StreamError)) throw error;

    // Provider messages and field values may contain user data.
    const status = error.metadata.responseCode;
    const rejectedFields = Object.keys(error.apiError?.exception_fields ?? {}).flatMap((field) =>
      field.split(/[.[\]]/));
    const fields = ["id", "type", "created_by_id", "members", "custom", "video", "ring", "settings_override"]
      .filter((field) => rejectedFields.includes(field));
    console.error("Stream rechazó una operación de llamada.", {
      step, status, code: error.code, fields, requestId: error.metadata.clientRequestId,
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
      create: "Stream rechazó la creación de la llamada. Revisa el registro de /api/call para identificar el motivo.",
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

  const { grants, settings } = await streamCallStep("type", stream.video.getCallType({ name: callType }));
  const issues = videoPermissionIssues(grants);
  if (issues.length) {
    throw new HttpError(503, `Revisa los permisos del tipo de llamada. ${issues.join(". ")}.`);
  }

  if (settings.encryption?.mode === "auto-on") {
    throw new HttpError(503, "El tipo exige cifrado de extremo a extremo automático. Usa el modo Enabled en Stream para este cliente.");
  }
  const settingsIssues = videoTypeSettingsIssues(settings);
  if (settingsIssues.length) {
    throw new HttpError(503, "Actualiza los ajustes de llamada una vez con pnpm video:permissions --apply y vuelve a intentar.");
  }

  const id = randomUUID();
  await streamCallStep("create", stream.video.call(callType, id).getOrCreate({
    data: {
      created_by_id: user.uid,
      members,
      custom: { unichat_video: video },
    },
  }));
  return { type: callType, id };
});
