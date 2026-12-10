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
