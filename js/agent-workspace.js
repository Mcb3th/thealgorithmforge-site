// Development only. All authorization is enforced by workforce RPCs.
const client=window.supabase.createClient("https://cshieqpygwmafeydfuso.supabase.co","sb_publishable_orFar6coBZsEvLKiavzD6A_5CZRem5r",{auth:{storageKey:"af-development-agent-auth"}});
const el=id=>document.getElementById(id);
const login=el("agentLogin"),panel=el("agentPanel"),status=el("agentStatus"),clients=el("agentClients"),content=el("agentContent");
let generation=0,selection=0,activeUserId=null;
const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
async function rpc(name,args={}){const {data,error}=await client.rpc(name,args);if(error)throw error;return data;}
function clear(){activeUserId=null;generation++;selection++;panel.hidden=true;login.hidden=false;clients.replaceChildren();content.replaceChildren();}
async function openClient(c){
 const g=generation,s=++selection;content.replaceChildren(node("h2",c.business_name));
 let permissions;try{permissions=await rpc("agent_get_permissions",{p_client_id:c.client_id});}catch{if(g===generation&&s===selection)status.textContent="Permissions unavailable.";return;}if(g!==generation||s!==selection)return;
 const form=node("form"),title=node("input"),caption=node("textarea"),type=node("select"),save=node("button","Create private draft");
 title.required=true;title.maxLength=250;title.placeholder="Draft title";caption.maxLength=20000;caption.placeholder="Caption";
 for(const t of ["static_post","carousel","short_form_video","story","other"])type.append(new Option(t,t));
 for(const [label,input] of [["Title",title],["Content type",type],["Caption",caption]]){const l=node("label",label);l.append(input);form.append(l);}
 form.append(save);if(permissions.includes('drafts.create'))content.append(form);
 form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await rpc("agent_create_draft",{p_client_id:c.client_id,p_title:title.value,p_content_type:type.value,p_caption:caption.value});if(g===generation&&s===selection)await openClient(c);}catch{if(g===generation&&s===selection)status.textContent="Draft creation denied or unavailable.";}finally{save.disabled=false;}};
 if(!permissions.includes("content.read"))return;
 try{const rows=await rpc("agent_get_content",{p_client_id:c.client_id});if(g!==generation||s!==selection)return;for(const row of rows){const article=node("article");article.append(node("h3",row.title),node("p",row.status),node("p",row.caption||""));if(permissions.includes("drafts.edit")&&row.status==="draft"&&row.approval_status==="not_requested"&&row.created_by===activeUserId){
 const edit=node("form"),t=node("input"),cap=node("textarea"),submit=node("button","Save draft changes");
 t.value=row.title;t.required=true;t.maxLength=250;t.setAttribute("aria-label","Draft title");
 cap.value=row.caption||"";cap.maxLength=20000;cap.setAttribute("aria-label","Draft caption");
 edit.append(t,cap,submit);article.append(edit);
 edit.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await rpc("agent_update_draft",{p_client_id:c.client_id,p_id:row.id,p_title:t.value,p_caption:cap.value});if(g===generation&&s===selection)await openClient(c);}catch{if(g===generation&&s===selection)status.textContent="Draft update denied or unavailable.";}finally{submit.disabled=false;}};
 }content.append(article);}}catch{if(g===generation&&s===selection)content.append(node("p","Content reading denied or unavailable."));}
}
async function restore(){clear();const g=generation;try{const {data,error}=await client.auth.getUser();if(error||!data.user)return;const rows=await rpc("agent_get_clients");if(g!==generation)return;activeUserId=data.user.id;login.hidden=true;panel.hidden=false;status.textContent="Signed in";for(const c of rows){const b=node("button",c.business_name);b.type="button";b.onclick=()=>openClient(c);clients.append(b);}if(!rows.length)clients.append(node("p","No accessible clients."));}catch{if(g===generation)status.textContent="Workspace access denied or unavailable.";}}
login.onsubmit=async e=>{e.preventDefault();const button=login.querySelector("button");button.disabled=true;try{const {error}=await client.auth.signInWithPassword({email:login.elements.email.value.trim(),password:login.elements.password.value});login.elements.password.value="";if(error)throw error;await restore();}catch{status.textContent="Sign-in failed.";}finally{button.disabled=false;}};
el("agentLogout").onclick=async()=>{clear();const {error}=await client.auth.signOut();status.textContent=error?"Sign-out failed. Retry before leaving this device.":"Signed out.";};
client.auth.onAuthStateChange(event=>{if(event==="SIGNED_OUT")clear();});
restore();
