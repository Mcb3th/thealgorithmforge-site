/* Workforce module: development review only. No production integration. */
export function mountWorkforce(root, client) {
  let generation = 0;
  const node = (tag, value) => { const n = document.createElement(tag); if(value !== undefined) n.textContent = value; return n; };
  const rpc = async (name, args = {}) => { const {data,error} = await client.rpc(name,args); if(error) throw error; return data; };
  async function refresh() {
    const current = ++generation;
    root.replaceChildren(node('p','Loading team management…'));
    try {
      const members = await rpc('workforce_list_members');
      const clients = await rpc('workforce_list_clients');
      const clientName = id => clients.find(c=>c.client_id===id)?.business_name || 'Unavailable client';
      const activity = await rpc('workforce_get_activity',{p_limit:50});
      if(current !== generation) return;
      root.replaceChildren();
      const reload = node('button','Refresh'); reload.type='button'; reload.onclick=refresh; root.append(reload);
      const enrollment=node('form'); enrollment.className='workforce-member';
      enrollment.append(node('h3','Enroll existing authentication identity'),node('p','New agents start suspended with no client permissions. This does not create a login.'));
      const nameLabel=node('label','Display name'); const name=node('input'); name.required=true; name.maxLength=120; nameLabel.append(name);
      const identityLabel=node('label','Authentication user ID'); const identity=node('input'); identity.required=true; identity.pattern='[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'; identityLabel.append(identity);
      const enroll=node('button','Enroll suspended agent'); enroll.type='submit';
      const enrollmentMessage=node('p'); enrollmentMessage.setAttribute('role','status');
      enrollment.append(nameLabel,identityLabel,enroll,enrollmentMessage);
      enrollment.onsubmit=async event=>{event.preventDefault();if(!confirm('Enroll '+name.value.trim()+' as a suspended agent?'))return;enroll.disabled=true;try{await rpc('workforce_enroll_member',{p_user_id:identity.value.trim(),p_display_name:name.value.trim()});await refresh();}catch{enrollmentMessage.textContent='Unable to enroll identity. Verify the ID and membership.';enroll.disabled=false;}};
      root.append(enrollment);
      const permissionLabels = {'clients.read':'View client information','content.read':'View content','drafts.create':'Create drafts','drafts.edit':'Edit own drafts'};
      const memberName = id => members.find(m=>m.user_id===id)?.display_name || 'Unknown team member';
      for(const member of members) {
        const card = node('article'); card.className='workforce-member';
        card.append(node('h3',member.display_name),node('p','AI agent · '+(member.status==='active'?'Active':'Suspended')));
        for(const assignment of member.assignments) card.append(node('p',clientName(assignment.client_id)+': '+(assignment.permissions.map(p=>permissionLabels[p]||p).join(', ') || 'No permissions')));
        const permissions = [['clients.read','View client information'],['content.read','View content'],['drafts.create','Create drafts'],['drafts.edit','Edit own drafts']];
        const form = node('form'); form.className='workforce-assignment';
        const clientLabel=node('label','Client'); const clientId=node('select'); clientId.required=true; clientId.append(new Option('Select a business','')); for(const c of clients) clientId.append(new Option(c.business_name,c.client_id)); clientLabel.append(clientId); form.append(clientLabel);
        const fields=permissions.map(([key,label])=>{const wrap=node('label'); const input=node('input'); input.type='checkbox'; wrap.append(input,document.createTextNode(' '+label)); form.append(wrap); return [key,input];});
        clientId.onchange=()=>{const assignment=member.assignments.find(a=>a.client_id===clientId.value);for(const [key,input] of fields) input.checked=Boolean(assignment?.permissions.includes(key));};
        if(member.assignments.length===1 && clients.some(c=>c.client_id===member.assignments[0].client_id)){clientId.value=member.assignments[0].client_id;clientId.onchange();}
        const save=node('button','Save assignment'); save.type='submit'; form.append(save);
        const message=node('p'); message.setAttribute('role','status'); form.append(message);
        form.onsubmit=async event=>{event.preventDefault(); if(!confirm('Save client permissions for '+member.display_name+'?'))return;save.disabled=true;try{await rpc('workforce_set_assignment',{p_user_id:member.user_id,p_client_id:clientId.value.trim(),p_permissions:fields.filter(([,input])=>input.checked).map(([key])=>key)});await refresh();}catch{message.textContent='Unable to save assignment.';save.disabled=false;}};
        card.append(form);
        for(const assignment of member.assignments) {
          const revoke=node('button','Remove assignment: '+clientName(assignment.client_id)); revoke.type='button';
          revoke.onclick=async()=>{if(!confirm('Revoke all access to '+clientName(assignment.client_id)+' for '+member.display_name+'?'))return;revoke.disabled=true;try{await rpc('workforce_remove_assignment',{p_user_id:member.user_id,p_client_id:assignment.client_id});await refresh();}catch{revoke.disabled=false;message.textContent='Unable to remove assignment.';}};
          card.append(revoke);
        }

        const button=node('button',member.status==='active'?'Suspend':'Activate'); button.type='button';
        button.onclick=async()=>{ if(!confirm(button.textContent+' '+member.display_name+'?')) return; button.disabled=true; try {await rpc('workforce_set_status',{p_user_id:member.user_id,p_status:member.status==='active'?'suspended':'active'}); await refresh();} catch {button.disabled=false; card.append(node('p','Unable to change account status.'));} };
        card.append(button); root.append(card);
      }
      if(!members.length) root.append(node('p','No team members enrolled.'));
      for(const [label,records] of [['Agent activity',activity.agent_activity],['Owner activity',activity.owner_activity]]) {
        root.append(node('h3',label)); const list=node('ul');
        if(!records.length) list.append(node('li','No activity recorded yet.'));
        for(const entry of records) {
          const owner = label==='Owner activity';
          const actor = owner ? 'Owner' : memberName(entry.actor_id);
          const target = memberName(entry.target_id);
          const details = entry.details || {};
          const business = clientName(details.client_id || entry.client_id);
          const actions = {
            'member.enroll': 'Enrolled '+target+' as a suspended agent',
            'status.set': (details.status==='active'?'Activated ':'Suspended ')+target,
            'assignment.set': 'Updated '+target+' permissions for '+business+': '+((details.permissions||[]).map(p=>permissionLabels[p]||p).join(', ')||'No permissions'),
            'assignment.remove': 'Removed '+target+' access to '+business,
            'clients.read': 'Viewed client information for '+business,
            'content.read': 'Viewed content for '+business,
            'drafts.create': 'Created a private draft for '+business,
            'drafts.edit': 'Edited a private draft for '+business
          };
          const item=node('li'); const date=new Date(entry.occurred_at);
          item.append(node('strong',actor+': '+(actions[entry.action]||entry.action)),node('p',Number.isNaN(date.getTime())?'Time unavailable':date.toLocaleString()));
          list.append(item);
        }
        root.append(list);
      }
    } catch { if(current===generation) root.replaceChildren(node('p','Team management unavailable or access denied.')); }
  }
  refresh();
  return ()=>{generation++;root.replaceChildren();};
}
