# MAP frontend

The React/Vite client for the Multi-Agent Platform. It provides Google sign-in, conversation UI, agent selection, and an editable artifact workspace with sandboxed previews.

For complete setup instructions, environment variables, Docker usage, API routes, and architecture, see the [project README](../README.md).

For local frontend development, copy `.env.example` to `.env`, configure `VITE_SERVER_URL` and `VITE_FIREBASE_API_KEY`, then run:

```powershell
npm ci
npm run dev
```
