import { mountAgentView } from "./agent-view.js";

// Development only. All authorization is enforced by workforce RPCs.
const client=window.supabase.createClient("https://cshieqpygwmafeydfuso.supabase.co","sb_publishable_orFar6coBZsEvLKiavzD6A_5CZRem5r",{auth:{storageKey:"af-development-agent-auth"}});
const el=id=>document.getElementById(id);
const login=el("agentLogin"),panel=el("agentPanel"),status=el("agentStatus"),clients=el("agentClients"),content=el("agentContent");
let generation = 0, activeUserId = null, view = null;
function clear() {
 generation++;
 view?.dispose();
 view = null;
 activeUserId = null;
 panel.hidden = true;
 login.hidden = false;
}
async function restore() {
 clear();
 const g = generation;
 try {
  const {data,error} = await client.auth.getUser();
  if (g !== generation || error || !data.user) return;
  activeUserId = data.user.id;
  view = mountAgentView({client, clients, content, status, userId:activeUserId, onDenied: () => {
   clear();
   status.textContent = "Workspace access denied or unavailable.";
  }});
  await view.ready;
  if (g !== generation) return;
  login.hidden = true;
  panel.hidden = false;
 } catch {
  if (g !== generation) return;
  clear();
  status.textContent = "Workspace access denied or unavailable.";
 }
}
login.onsubmit=async e=>{e.preventDefault();const button=login.querySelector("button");button.disabled=true;try{const {error}=await client.auth.signInWithPassword({email:login.elements.email.value.trim(),password:login.elements.password.value});login.elements.password.value="";if(error)throw error;await restore();}catch{status.textContent="Sign-in failed.";}finally{button.disabled=false;}};
el("agentLogout").onclick=async()=>{clear();const {error}=await client.auth.signOut();status.textContent=error?"Sign-out failed. Retry before leaving this device.":"Signed out.";};
client.auth.onAuthStateChange((event,session)=>{if(event==="SIGNED_OUT"||(activeUserId&&session?.user?.id!==activeUserId))clear();});
restore();
