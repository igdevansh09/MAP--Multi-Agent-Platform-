# MAP Backend API Reference

This document explains every backend endpoint of **MAP — Multi-Agent Platform**: what it does, what to send, what you get back, and how it behaves internally. You should not need to open the source code to use or understand the API.

## Table of contents

1. [Overview](#1-overview)
2. [Conventions](#2-conventions)
3. [Endpoint index](#3-endpoint-index)
4. [Auth endpoints](#4-auth-endpoints)
5. [Chat endpoints](#5-chat-endpoints)
6. [Agent endpoint](#6-agent-endpoint)
7. [Data models](#7-data-models)
8. [Redis keys](#8-redis-keys)
9. [End-to-end example](#9-end-to-end-example)
10. [Internal service routes](#10-internal-service-routes)
11. [Environment variables](#11-environment-variables)
12. [Behaviors worth knowing](#12-behaviors-worth-knowing)

---

## 1. Overview

The backend is a small set of Node.js (Express, ES modules) services behind a single **API gateway**. Clients only ever talk to the gateway.

```mermaid
flowchart LR
    Client[Client] -->|HTTP + session cookie| Gateway[Gateway :3000]
    Gateway -->|/auth/*| Auth[Auth service :3001]
    Gateway -->|/chat/*| Chat[Chat service :3002]
    Gateway -->|/agent/*| Agent[Agent service :3003]
    Auth --> Mongo[(MongoDB)]
    Auth --> Redis[(Redis)]
    Chat --> Mongo
    Agent --> Redis
    Agent -->|save + load messages| Chat
    Agent --> LLMs[Groq / OpenRouter / Tavily]
    Gateway -->|session lookup| Redis
```

| Service | Port | What it does |
| ------- | ---- | ------------ |
| **Gateway** | 3000 | CORS, session check, forwards requests to the right service, serves `GET /auth/me` itself |
| **Auth** | 3001 | Verifies Firebase ID tokens, creates users, creates and deletes sessions |
| **Chat** | 3002 | Stores and reads conversations and messages (MongoDB) |
| **Agent** | 3003 | LangGraph pipeline that routes a prompt to `chat`, `search` or `coding` and saves the result |

**Base URL (local):** `http://localhost:3000`

---

## 2. Conventions

### Authentication

- Login happens once via `POST /auth/login` with a **Firebase ID token**.
- On success the server sets an **HTTP-only cookie** named `session`. The browser sends it automatically on later requests.
- Every route except `/auth/login` and `/auth/logout` requires a valid session.
- Send requests with credentials, for example `fetch(url, { credentials: "include" })` or `axios` with `withCredentials: true`. The gateway only allows the origin set in `FRONTEND_URL`.

| Cookie property | Value |
| --------------- | ----- |
| Name | `session` |
| `httpOnly` | `true` |
| `sameSite` | `strict` |
| `secure` | `true` only when `COOKIE_SECURE=true` (use this on HTTPS) |
| Lifetime | 7 days (fixed, not renewed on use) |

### Request and response format

- Bodies are JSON. Send `Content-Type: application/json`.
- Errors are always JSON in the form:

```json
{ "message": "Human-readable error text" }
```

### How the user is identified internally

After the gateway validates the session, it adds an `x-user-id` header to requests it forwards to the **Chat** and **Agent** services. Those services trust this header. Clients never send it and must not rely on it.

### Status codes used

| Code | Meaning in this API |
| ---- | ------------------- |
| `200` | Success |
| `201` | Resource created (conversation, message) |
| `400` | Missing or invalid input. **The gateway also returns `400` (not `401`) when the session cookie is missing or expired** |
| `401` | `x-user-id` header missing. Only possible if a service is called directly, bypassing the gateway |
| `404` | Conversation not found (or it belongs to another user) |
| `500` | Unexpected server or provider error |

---

## 3. Endpoint index

All paths are relative to the gateway base URL.

| Method | Path | Auth required | Purpose |
| ------ | ---- | :-----------: | ------- |
| `POST` | [`/auth/login`](#post-authlogin) | No | Verify Firebase token, create session |
| `POST` | [`/auth/logout`](#post-authlogout) | No | Delete session, clear cookie |
| `GET` | [`/auth/me`](#get-authme) | Yes | Current user from the session |
| `GET` | [`/chat/create-conversation`](#get-chatcreate-conversation) | Yes | Create an empty conversation |
| `GET` | [`/chat/get-conversations`](#get-chatget-conversations) | Yes | List the user's conversations |
| `POST` | [`/chat/update-conversation`](#post-chatupdate-conversation) | Yes | Rename a conversation |
| `POST` | [`/chat/save-message`](#post-chatsave-message) | Yes | Store one message |
| `GET` | [`/chat/get-messages/:conversationId`](#get-chatget-messagesconversationid) | Yes | Load all messages of a conversation |
| `POST` | [`/agent/chat`](#post-agentchat) | Yes | Run the AI pipeline on a prompt |
| `GET` | `/` | No | Gateway health text: `Hello Gateway Root` |

---

## 4. Auth endpoints

### `POST /auth/login`

Exchanges a Firebase ID token for a server session.

**Request body**

| Field | Type | Required | Description |
| ----- | ---- | :------: | ----------- |
| `token` | string | Yes | Firebase ID token obtained after Google sign-in on the client |

```json
{ "token": "<firebase-id-token>" }
```

**What happens**

1. The auth service verifies the token with Firebase Admin.
2. It looks up the user by `firebaseUid`. If none exists, it creates one from the token's `name`, `email` and `picture`.
3. It creates a random session ID and stores the user's `userId`, `name`, `email` and `avatar` in Redis under `session-<id>` for 7 days.
4. It sets the `session` cookie.

**Success `200`** returns the full user document:

```json
{
  "_id": "665f1c2e9b1d4a0012ab34cd",
  "firebaseUid": "AbC123...",
  "name": "Jane Doe",
  "email": "jane@example.com",
  "avatar": "https://lh3.googleusercontent.com/...",
  "createdAt": "2026-01-10T09:30:00.000Z",
  "updatedAt": "2026-01-10T09:30:00.000Z",
  "__v": 0
}
```

**Errors**

| Status | When | Body |
| ------ | ---- | ---- |
| `500` | Token missing, invalid or expired, or a database/Redis failure | `{ "message": "Login error ..." }` |

---

### `POST /auth/logout`

Ends the session.

**Request body:** none.

**What happens:** deletes `session-<id>` from Redis using the `session` cookie and clears the cookie. It does not require a valid session, so calling it while logged out still succeeds.

**Success `200`**

```json
{ "message": "User logged out successfully" }
```

**Errors:** `500` with `{ "message": "Logout error ..." }` on a Redis failure.

---

### `GET /auth/me`

Returns the currently logged-in user. This route is answered by the **gateway itself** (the auth service is not called).

**Request:** no body. Requires the `session` cookie.

**Success `200`** returns the snapshot stored at login time, not a fresh database read:

```json
{
  "userId": "665f1c2e9b1d4a0012ab34cd",
  "name": "Jane Doe",
  "email": "jane@example.com",
  "avatar": "https://lh3.googleusercontent.com/..."
}
```

**Errors**

| Status | When | Body |
| ------ | ---- | ---- |
| `400` | No `session` cookie, or the session expired or was logged out | `{ "message": "Unauthorized" }` |
| `500` | Redis failure | `{ "message": "protect error ..." }` |

---

## 5. Chat endpoints

These manage conversations and messages. Every query is scoped to the logged-in user, so you can never read or write another user's data. All five require a valid session.

> You usually do not need to call `/chat/save-message` yourself. `POST /agent/chat` already saves both the user message and the assistant reply.

### `GET /chat/create-conversation`

Creates a new, empty conversation for the user. (It is a `GET` in this API even though it creates data.)

**Request:** no body, no parameters.

**Success `201`**

```json
{
  "_id": "6660aa11bb22cc33dd44ee55",
  "title": "New Chat",
  "userId": "665f1c2e9b1d4a0012ab34cd",
  "createdAt": "2026-01-10T09:35:00.000Z",
  "updatedAt": "2026-01-10T09:35:00.000Z",
  "__v": 0
}
```

**Errors:** `500` `{ "message": "Conversation creation error" }`.

---

### `GET /chat/get-conversations`

Lists all conversations of the user, most recently updated first.

**Request:** no body, no parameters.

**Success `200`:** an array of conversation objects (same shape as above). Empty array if the user has none.

**Errors:** `500` `{ "message": "Conversation fetch error" }`.

---

### `POST /chat/update-conversation`

Renames a conversation.

**Request body**

| Field | Type | Required | Description |
| ----- | ---- | :------: | ----------- |
| `id` | string | Yes | Conversation `_id` (valid MongoDB ObjectId) |
| `title` | string | Yes | New title. Must be non-empty. Surrounding spaces are trimmed |

```json
{ "id": "6660aa11bb22cc33dd44ee55", "title": "Trip planning" }
```

**Success `200`:** the updated conversation object.

**Errors**

| Status | Message |
| ------ | ------- |
| `400` | `A valid conversation id is required` |
| `400` | `A non-empty title is required` |
| `404` | `Conversation not found` (wrong id, or not owned by the user) |
| `500` | `Conversation update error` |

---

### `POST /chat/save-message`

Stores a single message in a conversation.

**Request body**

| Field | Type | Required | Description |
| ----- | ---- | :------: | ----------- |
| `conversationId` | string | Yes | Valid ObjectId of an existing conversation owned by the user |
| `role` | string | Yes | `"user"` or `"assistant"` |
| `content` | string | Yes | Message text. Must be non-empty. Trimmed before saving |
| `images` | string[] | No | Image URLs (for example search-result thumbnails) |
| `artifacts` | object[] | No | Generated code artifacts, see [Artifact object](#artifact-object) |

```json
{
  "conversationId": "6660aa11bb22cc33dd44ee55",
  "role": "user",
  "content": "Hello!"
}
```

**Success `201`:** the saved message:

```json
{
  "_id": "6660ab00bb22cc33dd44ee99",
  "conversationId": "6660aa11bb22cc33dd44ee55",
  "role": "user",
  "content": "Hello!",
  "images": [],
  "artifacts": [],
  "createdAt": "2026-01-10T09:36:00.000Z",
  "updatedAt": "2026-01-10T09:36:00.000Z",
  "__v": 0
}
```

**Errors**

| Status | Message |
| ------ | ------- |
| `400` | `A valid conversation id is required` |
| `400` | `role must be user or assistant` |
| `400` | `A non-empty content string is required` |
| `404` | `Conversation not found` |
| `500` | `Message save error` |

---

### `GET /chat/get-messages/:conversationId`

Returns every message of a conversation in chronological order (oldest first).

**URL parameter:** `conversationId` — valid ObjectId of a conversation owned by the user.

**Success `200`:** an array of message objects (shape shown above). Empty array for a new conversation.

**Errors**

| Status | Message |
| ------ | ------- |
| `400` | `A valid conversation id is required` |
| `404` | `Conversation not found` |
| `500` | `Message get error` |

---

## 6. Agent endpoint

### `POST /agent/chat`

The main AI endpoint. It takes a prompt, decides which agent should answer, produces the answer, **saves both messages to the conversation**, and returns the result.

**Request body**

| Field | Type | Required | Description |
| ----- | ---- | :------: | ----------- |
| `prompt` | string | Yes | The user's message. Must be non-empty. Trimmed |
| `conversationId` | string | Yes | An existing conversation owned by the user (create one first) |
| `agent` | string | No | `auto` (default behavior), `chat`, `search` or `coding`. Any other value falls back to `chat` |

```json
{
  "prompt": "Build a to-do app in HTML, CSS and JS",
  "conversationId": "6660aa11bb22cc33dd44ee55",
  "agent": "auto"
}
```

**Success `200`**

| Field | Type | Present when | Description |
| ----- | ---- | ------------ | ----------- |
| `answer` | string | Always | The assistant's reply (Markdown) |
| `images` | string[] | Search agent ran | Image URLs returned by Tavily. Omitted otherwise |
| `artifacts` | object[] | Coding agent ran | Generated project files. See [Artifact object](#artifact-object). Empty array when no files were produced |

**Errors**

| Status | When | Body |
| ------ | ---- | ---- |
| `400` | `prompt` empty or `conversationId` missing | `{ "message": "A prompt and conversation id are required" }` |
| `400` | Missing/expired session (from the gateway) | `{ "message": "Unauthorized" }` |
| `500` | Any failure: unknown or foreign conversation, model or search provider error, empty model reply | `{ "message": "Agent request failed" }` |

#### How the request is processed

```mermaid
flowchart TD
    A[POST /agent/chat] --> R{agent = auto?}
    R -- No --> V[Use the chosen agent. Invalid value becomes chat]
    R -- Yes --> L[Router LLM picks chat, search or coding]
    V --> X{Which agent?}
    L --> X
    X -- chat --> C[Chat agent]
    X -- search --> S[Search agent: Tavily] --> C
    X -- coding --> K[Coding agent]
    C --> P[Save user + assistant messages]
    K --> P
    P --> O[Return answer, images, artifacts]
```

1. **Routing.** If `agent` is `chat`, `search` or `coding`, that agent is used. If it is `auto` or missing, a Groq model reads the prompt and answers with one word (`chat`, `search` or `coding`). Any unexpected output falls back to `chat`.
2. **Agent runs** (details below).
3. **Persistence.** After a successful reply, the agent service calls the Chat service twice to store the user message and then the assistant message (with `images` and `artifacts`). It also updates the Redis conversation cache.
4. **Response** is returned to the client.

#### The three agents

| Agent | Model / tool | What it does |
| ----- | ------------ | ------------ |
| **chat** | Groq `openai/gpt-oss-120b` | Answers using the system prompt, the last messages of the conversation as context, and Tavily results if the search agent ran before it. Returns Markdown |
| **search** | Tavily (up to 5 results, images included) | Searches the web for the prompt, stores results and image URLs in the state, then hands over to the **chat** agent, which writes the final answer using those results as untrusted reference material |
| **coding** | Groq for intent, OpenRouter `deepseek/deepseek-chat` for generation (temperature 0, max 2500 tokens) | Classifies the request, then either generates project files or writes a Markdown explanation |

**Coding agent in detail**

1. A model classifies the request into one of: `CODE_GENERATION`, `CODE_REVIEW`, `CODE_EXPLANATION`, `DEBUGGING`, `OPTIMIZATION`, `CONVERSION`, `DOCUMENTATION`.
2. If the intent is `CODE_GENERATION`, the code model is asked for strict JSON `{ "files": [{ "name", "content" }] }`. The valid files become one artifact and `answer` is a short text such as `Generated 3 files.` If the JSON cannot be parsed, `answer` is `Code generation completed, but no files were produced.` and `artifacts` is `[]`.
3. For every other intent, the model returns a Markdown write-up (overview, explanation, problems, improvements, best practices, optimized code if needed). `artifacts` is `[]`.

#### Artifact object

Returned in `artifacts` and stored on assistant messages.

```json
{
  "id": 1768037760123,
  "type": "Project",
  "title": "Build a to-do app in HTML, CSS and JS",
  "files": [
    { "name": "index.html", "content": "<!doctype html>..." },
    { "name": "style.css",  "content": "body { ... }" },
    { "name": "script.js",  "content": "const form = ..." }
  ]
}
```

| Field | Type | Description |
| ----- | ---- | ----------- |
| `id` | number | Creation timestamp in milliseconds |
| `type` | string | Currently always `"Project"` |
| `title` | string | The original prompt |
| `files` | object[] | Each file has `name` and `content` (full file text) |

#### Example responses

**Chat**

```json
{ "answer": "Sure! Here is a short explanation of ..." }
```

**Search**

```json
{
  "answer": "According to the sources below, ...",
  "images": ["https://example.com/thumb1.jpg", "https://example.com/thumb2.jpg"]
}
```

**Coding (generation)**

```json
{
  "answer": "Generated 3 files.",
  "artifacts": [
    {
      "id": 1768037760123,
      "type": "Project",
      "title": "Build a to-do app in HTML, CSS and JS",
      "files": [{ "name": "index.html", "content": "..." }]
    }
  ]
}
```

---

## 7. Data models

### User (MongoDB, auth service)

| Field | Type | Notes |
| ----- | ---- | ----- |
| `_id` | ObjectId | Used as `userId` everywhere else |
| `firebaseUid` | string | Unique. Links to the Firebase account |
| `name` | string | From the Google profile |
| `email` | string | From the Google profile |
| `avatar` | string | Profile picture URL |
| `createdAt`, `updatedAt` | date | Automatic |

### Conversation (MongoDB collection `conversations`)

| Field | Type | Notes |
| ----- | ---- | ----- |
| `_id` | ObjectId | |
| `title` | string | Default `"New Chat"`, trimmed |
| `userId` | string | Owner. Required |
| `createdAt`, `updatedAt` | date | Automatic |

### Message (MongoDB collection `messages`)

| Field | Type | Notes |
| ----- | ---- | ----- |
| `_id` | ObjectId | |
| `conversationId` | ObjectId | Reference to the conversation. Required |
| `role` | string | `user` or `assistant`. Required |
| `content` | string | Required, trimmed |
| `images` | string[] | Defaults to `[]` |
| `artifacts` | Artifact[] | Defaults to `[]` |
| `createdAt`, `updatedAt` | date | Automatic |

---

## 8. Redis keys

| Key | Value | Expiry | Written by |
| --- | ----- | ------ | ---------- |
| `session-<sessionId>` | JSON: `{ userId, name, email, avatar }` | 7 days | Auth service on login; read by the gateway; deleted on logout |
| `messages-<conversationId>` | JSON array of `{ role, content }` | 24 hours when first loaded from the database; later updates rewrite the key without an expiry | Agent service. Used as chat context. Capped at the 20 most recent messages whenever a new message is added |

If the cache is empty, the agent service loads the full conversation from the Chat service and caches it.

---

## 9. End-to-end example

The commands below use `curl` with a cookie file. Replace `<firebase-id-token>` with a real token from Firebase sign-in.

```bash
BASE=http://localhost:3000

# 1. Log in (stores the session cookie in cookies.txt)
curl -c cookies.txt -X POST $BASE/auth/login \
  -H "Content-Type: application/json" \
  -d '{"token":"<firebase-id-token>"}'

# 2. Check who is logged in
curl -b cookies.txt $BASE/auth/me

# 3. Create a conversation (copy the returned _id)
curl -b cookies.txt $BASE/chat/create-conversation

# 4. Ask something
curl -b cookies.txt -X POST $BASE/agent/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"What is the latest stable Node.js version?","conversationId":"<conversation-id>","agent":"search"}'

# 5. Rename the conversation
curl -b cookies.txt -X POST $BASE/chat/update-conversation \
  -H "Content-Type: application/json" \
  -d '{"id":"<conversation-id>","title":"Node.js versions"}'

# 6. Load the history
curl -b cookies.txt $BASE/chat/get-messages/<conversation-id>

# 7. Log out
curl -b cookies.txt -c cookies.txt -X POST $BASE/auth/logout
```

---

## 10. Internal service routes

These are the routes each service exposes on the private network. The gateway strips the prefix, so `/chat/get-conversations` at the gateway is `/get-conversations` on the chat service. **Only the gateway should be exposed publicly.**

| Service | Internal route | Gateway route |
| ------- | -------------- | ------------- |
| Auth `:3001` | `POST /login` | `POST /auth/login` |
| Auth `:3001` | `POST /logout` | `POST /auth/logout` |
| Chat `:3002` | `GET /create-conversation` | `GET /chat/create-conversation` |
| Chat `:3002` | `GET /get-conversations` | `GET /chat/get-conversations` |
| Chat `:3002` | `POST /update-conversation` | `POST /chat/update-conversation` |
| Chat `:3002` | `POST /save-message` | `POST /chat/save-message` |
| Chat `:3002` | `GET /get-messages/:conversationId` | `GET /chat/get-messages/:conversationId` |
| Agent `:3003` | `POST /chat` | `POST /agent/chat` |

Each service also answers `GET /` with a plain-text hello message. Docker Compose uses it as the health check.

The Agent service talks to the Chat service directly (`CHAT_SERVICE`) to load history and save messages, passing the same `x-user-id` header.

---

## 11. Environment variables

| Service | Variable | Purpose |
| ------- | -------- | ------- |
| Gateway | `PORT` | Listening port (3000) |
| Gateway | `FRONTEND_URL` | Single allowed CORS origin |
| Gateway | `AUTH_SERVICE`, `CHAT_SERVICE`, `AGENT_SERVICE` | Internal URLs the gateway proxies to |
| Gateway | `REDIS_URL` | Session lookup |
| Auth | `PORT` | Listening port (3001) |
| Auth | `MONGODB_URI` | User storage |
| Auth | `REDIS_URL` | Session storage |
| Auth | `FIREBASE_SERVICE_ACCOUNT_PATH` | Path to the Firebase Admin JSON key |
| Auth | `COOKIE_SECURE` | `true` to mark the session cookie `Secure` (HTTPS) |
| Chat | `PORT` | Listening port (3002) |
| Chat | `MONGODB_URI` | Conversation and message storage |
| Agent | `PORT` | Listening port (3003) |
| Agent | `MONGODB_URI`, `REDIS_URL` | Database and message cache |
| Agent | `CHAT_SERVICE` | Internal URL of the Chat service |
| Agent | `GROQ_API_KEY` | Router and chat model |
| Agent | `OPENROUTER_API_KEY` | Coding model |
| Agent | `TAVILY_API_KEY` | Web search |
| Agent | `GOOGLE_API_KEY` | Gemini client in `config/llmModels.js` |

Never commit the Firebase service-account file or any API key.

---

## 12. Behaviors worth knowing

- **Session errors are `400`, not `401`.** A missing or expired session returns `400 { "message": "Unauthorized" }` from the gateway. Handle it as "log in again".
- **Create the conversation first.** `POST /agent/chat` needs an existing conversation that belongs to the user. Otherwise the request fails with `500 Agent request failed`.
- **Nothing is saved when the agent fails.** Messages are stored only after the answer is produced, so a failed request leaves the conversation unchanged and is safe to retry.
- **IDs go in the body for update and save.** `update-conversation` expects `id` and `save-message` expects `conversationId` in the JSON body. Only `get-messages` uses a URL parameter.
- **Conversation order changes only on rename.** The list is sorted by `updatedAt`, and saving messages does not modify the conversation document. New messages therefore do not move a conversation to the top.
- **Context window.** Chat answers use the cached conversation history, which is trimmed to the 20 most recent messages as new ones are added. The coding agent does not use conversation history.
- **Search always goes through chat.** The search agent only collects results. The final text is written by the chat agent, and the response includes the Tavily `images`.
- **Search failures return `500`.** If Tavily errors or returns no results, the whole request fails.
- **`/auth/me` is a snapshot.** It returns what was stored at login for up to 7 days. Log in again to refresh profile data.
- **Login and logout are public.** They are the only routes that skip the session check.
- **Model selection.** The router, general chat and intent classification use the Groq model, coding generation uses the OpenRouter model, and the Gemini model defined in `config/llmModels.js` is not currently selected by any agent.
