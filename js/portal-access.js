// Shared portal identity resolution. Never grant admin status to workforce users.
// An empty assignment list is valid for an active workforce account.
export async function resolvePortalAccess(client) {
  const admin = await client.rpc("is_admin");
  if (admin.error) throw admin.error;
  if (admin.data === true) return { role: "admin" };
  if (admin.data !== false) throw new Error("Invalid administrator authorization response");
  const workforce = await client.rpc("agent_check_access");
  if (workforce.error) return { role: "denied" };
  if (!Array.isArray(workforce.data) || workforce.data.some(id => typeof id !== "string")) {
    return { role: "denied" };
  }
  return { role: "agent", clientIds: workforce.data };
}
