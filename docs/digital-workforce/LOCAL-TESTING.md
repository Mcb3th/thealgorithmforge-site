# Digital Workforce local preview

Do not merge this branch or deploy it to the production website. Its admin and agent clients use the development Supabase project cshieqpygwmafeydfuso.

## Windows PowerShell

Use a separate directory, not your existing production checkout:

```powershell
git clone --branch feature/ai-agent-access --single-branch https://github.com/Mcb3th/thealgorithmforge-site.git af-workforce-dev
cd af-workforce-dev
py -m http.server 8765 --bind 127.0.0.1
```

Open http://127.0.0.1:8765/admin.html and sign in with the manually provisioned development owner. Do not use production credentials. The development schema is incomplete; ordinary CRM dashboard queries may fail.

Agent preview: http://127.0.0.1:8765/agent-workspace.html

## Acceptance checks

- Owner sees Team Management; ordinary admins and agents cannot access it.
- Switching dashboard sections during authorization does not lose the navigation item.
- Owner can enroll existing development Auth users, assign permissions, remove assignments and suspend agents.
- Agent sees only assigned clients and permitted actions.
- Agent cannot edit another author's draft or content submitted for approval.
- Suspension and assignment removal deny subsequent server operations.
- Sign out clears visible data; reload restores only an authorized session.

Use synthetic clients and content only. Never enter real customer information. Stop the local server with Ctrl+C. Record errors without sharing passwords or access tokens.

This checklist is not evidence of completed browser tests.
