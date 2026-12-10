import type { CallSettingsRequest, CallSettingsResponse } from "@stream-io/node-sdk";

type Grants = Record<string, string[]>;

const generalRoles = ["user", "guest", "anonymous"];
const privatePermissions = [
  "*", "create-call", "read-call", "join-call", "join-backstage", "join-ended-call", "end-call",
  "update-call", "update-call-settings", "update-call-member", "remove-call-member",
  "update-call-permissions", "kick-user", "block-users", "mute-users",
];
const memberPermissions = ["read-call", "join-call", "send-audio", "send-video"];

export function videoPermissionIssues(grants: Grants) {
  const issues: string[] = [];
  for (const role of generalRoles) {
    const permissions = privatePermissions.filter((permission) => grants[role]?.includes(permission));
    if (permissions.length) issues.push(`${role} tiene permisos que debes quitar (${permissions.join(", ")})`);
  }
  const missing = memberPermissions.filter((permission) => !grants.call_member?.includes(permission));
  if (missing.length) issues.push(`call_member necesita estos permisos (${missing.join(", ")})`);
  return issues;
}

export function privateVideoGrants(grants: Grants): Grants {
  return {
    ...grants,
    ...Object.fromEntries(generalRoles.map((role) => [role,
      (grants[role] ?? []).filter((permission) => !privatePermissions.includes(permission)),
    ])),
    call_member: [...new Set([...(grants.call_member ?? []), ...memberPermissions])],
  };
}

const ring = {
  auto_cancel_timeout_ms: 30_000,
  incoming_call_timeout_ms: 30_000,
  missed_call_timeout_ms: 33_000,
};

export function videoTypeSettingsIssues(settings: CallSettingsResponse) {
  const issues: string[] = [];
  if (settings.video.camera_default_on !== false) issues.push("la cámara debe iniciar apagada");
  if (!settings.video.enabled) issues.push("el tipo debe admitir video");
  if (settings.lifecycle?.mode !== "single_use") issues.push("el ciclo de vida debe ser de un solo uso");
  if (settings.ring.auto_cancel_timeout_ms !== ring.auto_cancel_timeout_ms ||
      settings.ring.incoming_call_timeout_ms !== ring.incoming_call_timeout_ms ||
      settings.ring.missed_call_timeout_ms !== ring.missed_call_timeout_ms) {
    issues.push("el tiempo de timbrado debe ser de 30 segundos");
  }
  return issues;
}

export function privateVideoSettings(settings: CallSettingsResponse): CallSettingsRequest {
  return {
    video: { ...settings.video, enabled: true, camera_default_on: false },
    lifecycle: { mode: "single_use" },
    ring: { ...settings.ring, ...ring },
  };
}
