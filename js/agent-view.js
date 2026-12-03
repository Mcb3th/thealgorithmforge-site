// Shared restricted client and content views. Every data operation uses a workforce RPC.
export function mountAgentView({ client, clients, content, status, userId, onDenied, showContent = true }) {
  let active = true;
  let selection = 0;
  let checking = false;
  let clientSnapshot = null;
  let selectedClientId = null;
  let selectedPermissions = null;

  const node = (tag, text = "") => {
    const element = document.createElement(tag);
    element.textContent = text;
    return element;
  };

  async function rpc(name, args = {}) {
    const { data, error } = await client.rpc(name, args);
    if (error) throw error;
    return data;
  }

  function clearSelection() {
    selection++;
    selectedClientId = null;
    selectedPermissions = null;
    content.replaceChildren();
  }

  function labeledField(label, input) {
    const field = node("label", label);
    field.append(input);
    return field;
  }

  function draftForm(clientRow, isCurrent, draft) {
    const form = node("form");
    const title = node("input");
    title.required = true;
    title.maxLength = 250;
    title.value = draft?.title ?? "";
    title.placeholder = "Draft title";
    const caption = node("textarea");
    caption.maxLength = 20000;
    caption.value = draft?.caption ?? "";
    caption.placeholder = "Caption";
    const button = node("button", draft ? "Save draft changes" : "Create private draft");
    button.className = "btn";
    form.append(labeledField("Draft title", title));

    const type = node("select");
    if (!draft) {
      for (const [value, label] of [
        ["static_post", "Static post"],
        ["carousel", "Carousel"],
        ["short_form_video", "Short-form video"],
        ["story", "Story"],
        ["other", "Other"]
      ]) type.append(new Option(label, value));
      form.append(labeledField("Content type", type));
    }

    form.append(labeledField("Draft caption", caption), button);
    form.onsubmit = async event => {
      event.preventDefault();
      if (!isCurrent() || button.disabled) return;
      button.disabled = true;
      status.textContent = "";
      try {
        const fields = { p_client_id: clientRow.client_id, p_title: title.value, p_caption: caption.value };
        if (draft) {
          await rpc("agent_update_draft", { ...fields, p_id: draft.id });
        } else {
          await rpc("agent_create_draft", { ...fields, p_content_type: type.value });
        }
        if (isCurrent()) {
          await openClient(clientRow);
          if (active && selectedClientId === clientRow.client_id && !status.textContent) {
            status.textContent = draft ? "Draft updated." : "Draft created.";
          }
        }
      } catch {
        if (isCurrent()) status.textContent = draft ? "Unable to update draft." : "Unable to create draft.";
      } finally {
        button.disabled = false;
      }
    };
    return form;
  }

  async function openClient(clientRow) {
    clearSelection();
    const clientId = clientRow.client_id;
    selectedClientId = clientId;
    const current = selection;
    const isCurrent = () => active && selection === current;
    status.textContent = "";
    try {
      const permissions = await rpc("agent_get_permissions", { p_client_id: clientId });
      if (!isCurrent()) return;
      selectedPermissions = JSON.stringify([...permissions].sort());
      if (!permissions.includes("clients.read")) {
        status.textContent = "Client access revoked.";
        return;
      }
      content.append(node("h3", clientRow.business_name));
      if (!showContent) {
        if (clientRow.website) content.append(node("p", clientRow.website));
        if (clientRow.business_description) content.append(node("p", clientRow.business_description));
        return;
      }
      if (permissions.includes("drafts.create")) content.append(draftForm(clientRow, isCurrent));
      if (!permissions.includes("content.read")) {
        if (!permissions.includes("drafts.create")) content.append(node("p", "No content permissions for this client."));
        return;
      }
      const rows = await rpc("agent_get_content", { p_client_id: clientId });
      if (!isCurrent()) return;
      if (!rows.length) content.append(node("p", "No content yet."));
      for (const row of rows) {
        const article = node("article");
        article.append(node("h4", row.title), node("p", row.status), node("p", row.caption ?? ""));
        if (permissions.includes("drafts.edit") && row.status === "draft" &&
            row.approval_status === "not_requested" && row.created_by === userId) {
          article.append(draftForm(clientRow, isCurrent, row));
        }
        content.append(article);
      }
    } catch {
      if (isCurrent()) {
        clearSelection();
        status.textContent = "Client information or content is unavailable.";
      }
    }
  }

  async function loadClients() {
    clearSelection();
    clients.replaceChildren();
    const rows = await rpc("agent_get_clients");
    if (!active) return;
    clientSnapshot = JSON.stringify(rows.map(row => row.client_id).sort());
    for (const row of rows) {
      const button = node("button", row.business_name);
      button.type = "button";
      button.className = "btn";
      button.onclick = () => void openClient(row);
      clients.append(button);
    }
    if (!rows.length) clients.append(node("p", "No assigned clients."));
    status.textContent = "";
  }

  async function revalidate() {
    if (!active || checking || clientSnapshot === null) return;
    checking = true;
    try {
      const ids = await rpc("agent_check_access");
      if (!active) return;
      if (JSON.stringify([...ids].sort()) !== clientSnapshot) {
        await loadClients();
        return;
      }
      if (selectedClientId && selectedPermissions !== null) {
        const current = selection;
        const permissions = await rpc("agent_get_permissions", { p_client_id: selectedClientId });
        if (!active || current !== selection) return;
        if (JSON.stringify([...permissions].sort()) !== selectedPermissions) {
          clearSelection();
          status.textContent = "Permissions changed. Select your client again.";
        }
      }
    } catch {
      if (active) onDenied();
    } finally {
      checking = false;
    }
  }

  const onVisible = () => { if (!document.hidden) void revalidate(); };
  window.addEventListener("focus", onVisible);
  document.addEventListener("visibilitychange", onVisible);
  const timer = setInterval(onVisible, 30000);
  status.textContent = "Loading assigned clients…";

  return {
    ready: loadClients(),
    dispose() {
      active = false;
      clearSelection();
      clients.replaceChildren();
      clearInterval(timer);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    }
  };
}
