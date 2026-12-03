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

 // Navigation is a presentation restriction, not a substitute for database authorization.
const agentViews = new Set(["clients", "content"]);
export function canOpenPortalView(role, view) {
  if (role === "admin") return ["dashboard","clients","tasks","content","workforce"].includes(view);
  return role === "agent" && agentViews.has(view);
}
export function defaultPortalView(role) {
  return role === "admin" ? "dashboard" : role === "agent" ? "clients" : null;
}
