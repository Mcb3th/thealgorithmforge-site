import { resolvePortalAccess } from "../../js/portal-access.js";
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const mock = (admin, workforce) => ({rpc: async name => name === "is_admin" ? admin : workforce});
const ok = data => ({data,error:null});
const denied = {data:null,error:new Error("denied")};
assert((await resolvePortalAccess(mock(ok(true),denied))).role === "admin","owner");
assert((await resolvePortalAccess(mock(ok(false),ok([])))).role === "agent","active without assignments");
assert((await resolvePortalAccess(mock(ok(false),ok(["client-id"])))).role === "agent","assigned agent");
assert((await resolvePortalAccess(mock(ok(false),denied))).role === "denied","suspended or nonmember");
assert((await resolvePortalAccess(mock(ok(false),ok(null)))).role === "denied","invalid response");
assert((await resolvePortalAccess(mock(ok(false),ok([42])))).role === "denied","invalid client ID");
let failed=false;
try { await resolvePortalAccess(mock(denied,ok([]))); } catch { failed=true; }
assert(failed,"admin lookup failure must fail closed");
console.log("Seven portal access tests passed");
