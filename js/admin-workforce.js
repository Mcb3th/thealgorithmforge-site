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
      const activity = await rpc('workforce_get_activity',{p_limit:50});
      if(current !== generation) return;
      root.replaceChildren(node('h2','Team Management'));
      const reload = node('button','Refresh'); reload.type='button'; reload.onclick=refresh; root.append(reload);
      for(const member of members) {
        const card = node('article'); card.className='workforce-member';
        card.append(node('h3',member.display_name),node('p',member.role+' · '+member.status));
        for(const assignment of member.assignments) card.append(node('p',assignment.client_id+': '+assignment.permissions.join(', ')));
        const permissions = [['clients.read','View client information'],['content.read','View content'],['drafts.create','Create drafts'],['drafts.edit','Edit own drafts']];
        const form = node('form'); form.className='workforce-assignment';
        const clientLabel=node('label','Client ID'); const clientId=node('input'); clientId.required=true; clientId.placeholder='Client UUID'; clientLabel.append(clientId); form.append(clientLabel);
        const existing=node('select'); existing.append(new Option('New assignment',''));
        for(const assignment of member.assignments) existing.append(new Option(assignment.client_id,assignment.client_id));
        form.append(existing);
        const fields=permissions.map(([key,label])=>{const wrap=node('label'); const input=node('input'); input.type='checkbox'; wrap.append(input,document.createTextNode(' '+label)); form.append(wrap); return [key,input];});
        existing.onchange=()=>{clientId.value=existing.value;const assignment=member.assignments.find(a=>a.client_id===existing.value);for(const [key,input] of fields) input.checked=Boolean(assignment?.permissions.includes(key));};
        const save=node('button','Save assignment'); save.type='submit'; form.append(save);
        const message=node('p'); message.setAttribute('role','status'); form.append(message);
        form.onsubmit=async event=>{event.preventDefault(); if(!confirm('Save client permissions for '+member.display_name+'?'))return;save.disabled=true;try{await rpc('workforce_set_assignment',{p_user_id:member.user_id,p_client_id:clientId.value.trim(),p_permissions:fields.filter(([,input])=>input.checked).map(([key])=>key)});await refresh();}catch{message.textContent='Unable to save assignment.';save.disabled=false;}};
        card.append(form);
        const button=node('button',member.status==='active'?'Suspend':'Activate'); button.type='button';
        button.onclick=async()=>{ if(!confirm(button.textContent+' '+member.display_name+'?')) return; button.disabled=true; try {await rpc('workforce_set_status',{p_user_id:member.user_id,p_status:member.status==='active'?'suspended':'active'}); await refresh();} catch {button.disabled=false; card.append(node('p','Unable to change account status.'));} };
        card.append(button); root.append(card);
      }
      if(!members.length) root.append(node('p','No team members enrolled.'));
      for(const [label,records] of [['Agent activity',activity.agent_activity],['Owner activity',activity.owner_activity]]) {
        root.append(node('h3',label)); const list=node('ul');
        for(const entry of records) list.append(node('li',entry.occurred_at+' · '+entry.action+' · '+entry.actor_id));
        root.append(list);
      }
    } catch { if(current===generation) root.replaceChildren(node('p','Team management unavailable or access denied.')); }
  }
  refresh();
  return ()=>{generation++;root.replaceChildren();};
}
