import { authenticatedPost } from "../server/http.ts";
import { hasAvatarUpload, streamAdmin } from "../server/services.ts";

export default authenticatedPost(async (_request, user) => {
  const stream = streamAdmin();
  const name = (typeof user.name === "string" && user.name.trim().slice(0, 100)) || "Usuario";
  const image = typeof user.picture === "string" && user.picture.startsWith("https://")
    ? user.picture
    : undefined;

  const { users } = await stream.queryUsers({ payload: { filter_conditions: { id: user.uid }, limit: 1 } });
  const existing = users[0];
  if (!existing) {
    await stream.upsertUsers([{ id: user.uid, name, image }]);
  } else if (existing.name !== name || (!existing.image && image)) {
    await stream.updateUsersPartial({
      users: [{ id: user.uid, set: { name, ...(!existing.image && image ? { image } : {}) } }],
    });
  }

  return {
    token: stream.generateUserToken({ user_id: user.uid, validity_in_seconds: 60 * 60 }),
    avatarUpload: hasAvatarUpload(),
    videoCallType: process.env.STREAM_VIDEO_CALL_TYPE || undefined,
  };
});
