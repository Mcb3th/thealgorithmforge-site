# Digital Workforce local preview

Do not merge this branch or deploy it to the production website. Its admin and agent clients use the development Supabase project cshieqpygwmafeydfuso.

## Windows PowerShell

Use a separate directory, not your existing production checkout:

```powershell
git clone --branch feature/ai-agent-access --single-branch https://github.com/Mcb3th/thealgorithmforge-site.git af-workforce-dev
cd af-workforce-dev
py -m http.server 8765 --bind 127.0.0.1
```

Open http://127.0.0.1:8765/admin.html with the existing development owner, Aegis, or Rivet credentials. Use only development credentials. The development schema is incomplete, so ordinary CRM dashboard queries may fail.

The owner manages assignments and reviews activity under Team Management. Agents open Clients for assigned business information and Content for permitted content and private drafts. An active agent with no client assignments can sign in and sees an empty list.

The standalone fallback is available at http://127.0.0.1:8765/agent-workspace.html until both agent logins are verified in the shared portal with development credentials.

## Acceptance checks

- Owner sees Team Management; ordinary admins and agents cannot access it.
- Switching dashboard sections during authorization does not lose the navigation item.
- Owner can enroll existing development Auth users, assign permissions, remove assignments and suspend agents.
- Aegis and Rivet can sign in separately through the same admin login. Confirm each sees only assigned clients and permitted actions.
- The owner sees attributed draft activity under Team Management.
- Check that direct links to Team Management, setup tasks, and nested administrator routes resolve to a restricted agent view.
- Agent cannot edit another author's draft or content submitted for approval.
- Suspension and assignment removal deny subsequent server operations.
- Sign out clears visible data; reload restores only an authorized session.

Use synthetic clients and content only. Never enter real customer information. Stop the local server with Ctrl+C. Record errors without sharing passwords or access tokens.

Run the existing role checks with `node tests/workforce/portal-access.test.mjs`. The browser sign-in checks above use the actual development accounts.
