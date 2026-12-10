import { StreamError } from "@stream-io/node-sdk";
import { ConfigurationError, requiredEnv, streamAdmin } from "../server/services.ts";
import { privateVideoGrants, privateVideoSettings, videoPermissionIssues, videoTypeSettingsIssues } from "../server/videoPermissions.ts";

const builtInTypes = ["default", "development", "agent", "livestream", "audio_room", "audio_call"];

async function main() {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== "--apply")) {
    console.error("Usa pnpm video:permissions o pnpm video:permissions --apply.");
    process.exitCode = 1;
    return;
  }

  const name = requiredEnv("STREAM_VIDEO_CALL_TYPE");
  const stream = streamAdmin();
  const { grants, settings } = await stream.video.getCallType({ name });
  const permissionIssues = videoPermissionIssues(grants);
  const settingsIssues = videoTypeSettingsIssues(settings);
  const issues = [...permissionIssues, ...settingsIssues];

  if (!issues.length) {
    console.log("El tipo de llamada cumple los permisos y ajustes de UniChat.");
    return;
  }

  for (const issue of issues) console.log(issue);
  if (!args.length) {
    console.log("Para aplicar estos cambios al tipo configurado, ejecuta pnpm video:permissions --apply.");
    return;
  }
  if (builtInTypes.includes(name)) {
    console.error("Configura un tipo de llamada personalizado en STREAM_VIDEO_CALL_TYPE antes de aplicar cambios.");
    process.exitCode = 1;
    return;
  }

  await stream.video.updateCallType({
    name,
    ...(permissionIssues.length ? { grants: privateVideoGrants(grants) } : {}),
    ...(settingsIssues.length ? { settings: privateVideoSettings(settings) } : {}),
  });
  const updated = await stream.video.getCallType({ name });
  const remaining = [...videoPermissionIssues(updated.grants), ...videoTypeSettingsIssues(updated.settings)];
  if (remaining.length) {
    for (const issue of remaining) console.error(issue);
    process.exitCode = 1;
    return;
  }
  console.log("Permisos y ajustes guardados y verificados en Stream Video. Vuelve a probar la llamada.");
}

try {
  await main();
} catch (error) {
  if (error instanceof ConfigurationError) {
    console.error(error.message);
  } else if (error instanceof StreamError) {
    console.error("Stream rechazó la operación.", { status: error.metadata.responseCode, code: error.code });
  } else {
    console.error("No se pudieron comprobar los permisos en Stream Video.");
  }
  process.exitCode = 1;
}
