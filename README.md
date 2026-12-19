# MAP — Multi-Agent Platform

MAP is a full-stack AI workspace for conversations, web research, and code generation. It combines a React client, an Express API gateway, independent backend services, LangGraph routing, persistent conversation history, and an editable artifact preview.

> **Backend API documentation:** every endpoint, request/response body, error code and data model is explained in [docs/BACKEND_API.md](docs/BACKEND_API.md).

## Demo

[Watch the MAP demo on YouTube](https://www.youtube.com/watch?v=mL4RQrMoM_Q)

## Features

- Google sign-in with Firebase Authentication and server-side Firebase token verification.
- Cookie-backed sessions stored in Redis.
- User-scoped conversations and messages stored in MongoDB.
- Automatic or manual routing to the supported `chat`, `search`, and `coding` agents.
- Web research through Tavily, with source results and optional search-result image thumbnails.
- Code generation into editable project files, with Monaco Editor, a live preview, and a separate preview window.
- Sandboxed HTML previews with a restrictive Content Security Policy.

Image-generation, PDF-generation, and PowerPoint-generation agents are not part of the supported product.

## Architecture

```mermaid
flowchart LR
    Browser[React and Vite frontend] -->|HTTP and session cookie| Gateway[Express API gateway]
    Gateway --> Auth[Auth service]
    Gateway --> Chat[Chat service]
    Gateway --> Agent[LangGraph agent service]
    Auth --> Firebase[Firebase Admin]
    Auth --> Mongo[(MongoDB)]
    Auth --> Redis[(Redis)]
    Chat --> Mongo
    Agent --> Chat
    Agent --> Redis
    Agent --> Groq[Groq models]
    Agent --> RouterModel[OpenRouter coding model]
    Agent --> Tavily[Tavily search]
```

### Request and data flow

1. The frontend signs in with Google using Firebase and sends the Firebase ID token to the gateway.
2. The auth service verifies the token, creates or finds the user in MongoDB, and stores a session in Redis. The browser receives an HTTP-only session cookie.
3. Protected chat and agent requests pass through the gateway. Its middleware validates the Redis session and forwards the authenticated user ID to the downstream service.
4. The agent service routes the request to chat, search, or coding. Search results can be added to the chat context; coding responses can include project files.
5. Messages, search images, and artifacts are stored by the chat service in MongoDB. Recent conversation context is cached in Redis.

### Services and default ports

| Service | Container port | Responsibility |
| --- | ---: | --- |
| Frontend | 80 | Production Nginx server for the Vite build |
| Gateway | 3000 | CORS, session protection, and service proxying |
| Auth | 3001 | Firebase token verification and session lifecycle |
| Chat | 3002 | Conversations and messages |
| Agent | 3003 | LangGraph routing, chat, search, and code generation |
| MongoDB | 27017 | Users, conversations, and messages |
| Redis | 6379 | Sessions and recent conversation cache |

Only the frontend and gateway ports are published to the host by default. MongoDB and Redis remain on the Compose network.

## Requirements

- Docker Desktop with Docker Compose.
- A Firebase project configured for Google sign-in.
- A Firebase Admin service-account JSON file.
- Provider keys for Groq, Google, OpenRouter, and Tavily.
- The Firebase web API key used by the frontend.

The admin service-account JSON and provider keys are credentials. Do not commit them or copy them into an image.

## Run with Docker Compose

1. Copy `.env.example` to `.env` at the project root.
2. Fill in `VITE_FIREBASE_API_KEY`, `GROQ_API_KEY`, `GOOGLE_API_KEY`, `OPENROUTER_API_KEY`, and `TAVILY_API_KEY`.
3. Put your Firebase Admin service-account JSON at the path in `FIREBASE_SERVICE_ACCOUNT_FILE`, or change that variable to its location.
4. Build and start the application:

   ```powershell
   docker compose up --build
   ```

5. Open [http://localhost:5173](http://localhost:5173). The API gateway is available at [http://localhost:3000](http://localhost:3000).

Useful commands:

```powershell
docker compose ps
docker compose logs -f gateway agent
docker compose down
```

MongoDB and Redis use named volumes. `docker compose down` preserves their data; `docker compose down -v` deletes it.

### Compose environment variables

| Variable | Purpose |
| --- | --- |
| `FRONTEND_PORT`, `GATEWAY_PORT` | Host ports for the web client and gateway |
| `FRONTEND_URL` | Allowed browser origin for gateway CORS |
| `VITE_SERVER_URL` | Gateway URL embedded in the frontend build |
| `VITE_FIREBASE_API_KEY` | Firebase web configuration key; restrict it in Firebase Console |
| `MONGODB_URI`, `REDIS_URL` | Backend connection URLs |
| `FIREBASE_SERVICE_ACCOUNT_FILE` | Host path to the Firebase Admin JSON credential |
| `COOKIE_SECURE` | Set to `true` when serving over HTTPS |
| `GROQ_API_KEY`, `GOOGLE_API_KEY`, `OPENROUTER_API_KEY`, `TAVILY_API_KEY` | Model and search provider credentials |

The Docker Compose defaults are for local development. For a public deployment, use HTTPS, set `COOKIE_SECURE=true`, restrict CORS to the real frontend origin, and use authenticated managed MongoDB and Redis services. Configure secrets through the deployment platform rather than a checked-in `.env` file.

## Local development

Docker Compose is the recommended way to run the full stack. To run individual services in watch mode:

1. Start MongoDB and Redis, either locally or with Docker.
2. Copy each service's `.env.example` to `.env` in that service directory and set the required values. The Firebase Admin key must be available to the auth service.
3. Install and start each backend package from its own directory:

   ```powershell
   cd backend\gateway
   npm ci
   npm run dev
   ```

   Repeat for `backend\services\auth`, `backend\services\chat`, and `backend\services\agent`.
4. Copy `frontend\.env.example` to `frontend\.env`, set the Firebase API key and local gateway URL, then run:

   ```powershell
   cd frontend
   npm ci
   npm run dev
   ```

The service `.env.example` files use `localhost` URLs for host-run development. The root `.env.example` uses Compose service names where appropriate and is for Docker Compose.

## Agent behavior

| Selection | Behavior |
| --- | --- |
| Auto | Routes requests to chat, search, or coding |
| Chat | General conversation with recent conversation context |
| Search | Searches current information with Tavily, then uses the results as context |
| Coding | Classifies the coding request and generates project files when appropriate |

The router and general chat use the configured Groq model. Coding uses the configured OpenRouter model. Search uses Tavily. The supported-agent list is defined in `backend/services/agent/agents/router.agent.js` and the graph is in `backend/services/agent/graph/graph.js`.

Search-result thumbnails are separate from an image-generation agent; the search integration can still return images when Tavily provides them.

## API routes

All browser requests go through the gateway. Authentication is cookie-based after login.

| Method | Gateway route | Purpose |
| --- | --- | --- |
| `POST` | `/auth/login` | Verify a Firebase ID token and create a session |
| `POST` | `/auth/logout` | Remove the session and clear the cookie |
| `GET` | `/auth/me` | Return the current authenticated user |
| `GET` | `/chat/create-conversation` | Create a conversation |
| `GET` | `/chat/get-conversations` | List the current user's conversations |
| `POST` | `/chat/update-conversation` | Update a conversation title |
| `POST` | `/chat/save-message` | Save a message |
| `GET` | `/chat/get-messages/:conversationId` | Load a conversation's messages |
| `POST` | `/agent/chat` | Run an agent request |

An agent request accepts `prompt`, `conversationId`, and an optional `agent` value (`auto`, `chat`, `search`, or `coding`). Responses contain `answer` and may contain `images` or `artifacts`.

For full request and response examples, validation rules, error messages, data models and agent internals, see the [Backend API Reference](docs/BACKEND_API.md).

## Artifacts and preview security

Code-generation artifacts are stored on assistant messages as files with names and contents. In the frontend, users can switch between Code and Preview, edit files in Monaco, copy or download the selected file, and open the preview in a separate window.

The preview runs in an iframe with `sandbox="allow-scripts"` and no `allow-same-origin`. The generated document also receives a restrictive CSP that blocks network connections, external resources, forms, and nested frames. This is a containment measure, not a substitute for reviewing generated code.

## Project layout

```text
backend/
  gateway/                 Express API gateway and session middleware
  services/
    agent/                 LangGraph router and supported agents
    auth/                  Firebase verification and session endpoints
    chat/                  MongoDB conversation and message APIs
  shared/redis/            Shared Redis client
  Dockerfile               Parameterized backend service image
frontend/
  src/components/          Chat, sidebar, artifacts, and Monaco editor UI
  src/features/            Frontend API operations
  src/stores/              Zustand conversation, message, and user stores
  Dockerfile               Vite build served by Nginx
docs/
  BACKEND_API.md           Detailed backend endpoint reference
docker-compose.yml         Full local stack
```

## Validation

Frontend checks:

```powershell
cd frontend
npm run lint
npm run build
```

Backend syntax checks can be run from `backend`:

```powershell
node --check gateway\index.js
node --check services\auth\index.js
node --check services\chat\index.js
node --check services\agent\index.js
```

Validate Compose configuration and build the images from the project root:

```powershell
docker compose config --quiet
docker compose build
```

There is not yet a configured automated backend test suite.