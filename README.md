# TaskFlow Backend

A scalable task management REST API built with Node.js and Express, featuring real-time updates via Socket.IO.

---

## Table of Contents

- [Setup](#setup)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Real-time Events](#real-time-events)
- [Architecture](#architecture)
- [Trade-offs](#trade-offs)
- [Production Improvements](#production-improvements)

---

## Setup

**Prerequisites:** Node.js 20+

```bash
# Install dependencies
npm install

# Copy and configure environment
cp .env .env.local   # edit values as needed

# Start development server (hot reload)
npm run dev

# Start production server
npm start

# Run tests with coverage
npm test
```

**Docker**

```bash
docker build -t taskflow-backend .
docker run -p 3001:3001 --env-file .env taskflow-backend
```

The server starts on `http://localhost:3001` by default.

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | HTTP port |
| `NODE_ENV` | `development` | Affects log verbosity and error stack exposure |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed origin for CORS and Socket.IO |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate limit window in milliseconds |
| `RATE_LIMIT_MAX` | `100` | Max requests per window per IP |

---

## API Reference

Base path: `/api/tasks`

### List tasks

```
GET /api/tasks
```

Query parameters:

| Param | Type | Description |
|---|---|---|
| `status` | `pending` \| `in-progress` \| `completed` | Filter by status |
| `search` | string | Case-insensitive title search |
| `page` | number | Page number (default: `1`) |
| `limit` | number | Results per page, max `100` (default: `10`) |

Response:
```json
{
  "success": true,
  "data": [...],
  "total": 6,
  "page": 1,
  "limit": 10,
  "totalPages": 1
}
```

### Get task

```
GET /api/tasks/:id
```

### Create task

```
POST /api/tasks
Content-Type: application/json

{
  "title": "My task",         // required
  "description": "Details",   // optional, default ""
  "status": "pending"         // optional, default "pending"
}
```

### Update task

```
PATCH /api/tasks/:id
Content-Type: application/json

{
  "title": "Updated title",
  "status": "completed"
}
```

All fields are optional — only provided fields are updated.

### Delete task

```
DELETE /api/tasks/:id
```

### Health check

```
GET /health
```

Returns `{ "status": "ok", "uptime": <seconds> }`.

---

## Real-time Events

Connect a Socket.IO client to the server root. The server emits the following events on every mutation:

| Event | Payload | Trigger |
|---|---|---|
| `task:created` | task object | New task created |
| `task:updated` | task object | Task fields updated (no status change) |
| `task:statusChanged` | `{ id, status, task }` | Task status changed |
| `task:deleted` | `{ id }` | Task deleted |

`task:statusChanged` is emitted instead of `task:updated` when the status field changes, allowing clients to react differently (e.g. play a sound, move a card between columns).

---

## Architecture

```
src/
├── server.js          HTTP server + Socket.IO bootstrap, graceful shutdown
├── app.js             Express app factory — receives io, returns app
├── routes/
│   └── taskRoutes.js  Route definitions
├── controllers/
│   └── taskController.js  HTTP layer: parse request, call service, emit socket event, respond
├── services/
│   └── taskService.js     Business logic and in-memory data store
├── middleware/
│   ├── logging.js         Morgan piped through Winston
│   ├── rateLimiter.js     express-rate-limit, configurable via env
│   └── errorHandler.js    attachSocket, centralized error handler, 404 handler
└── utils/
    └── logger.js          Winston logger — pretty in dev, JSON in prod
```

### Key decisions

**Service layer isolation.** All business logic lives in `taskService.js`. Controllers only handle HTTP concerns (parsing, responding, emitting events). This means swapping the in-memory store for a real database requires changes only in the service layer — controllers and routes are untouched.


**Socket.IO injected via middleware.** `req.io` is attached by `attachSocket` middleware so controllers can emit events without importing a global socket instance. This keeps the socket reference scoped to the request cycle and avoids module-level coupling.

**Differentiated socket events.** The service returns a `statusChanged` flag from `updateTask`. The controller uses this to emit `task:statusChanged` vs `task:updated`, giving frontend clients a typed signal to act on (e.g. animate a column transition) without needing to diff the payload themselves.

**Structured logging.** Morgan HTTP logs are streamed through Winston rather than written to stdout separately. In production the logger emits JSON, making logs parseable by log aggregators (Datadog, CloudWatch, etc.) without extra parsing config.

**Error propagation via `statusCode`.** Service functions attach a `statusCode` to thrown errors. The centralized error handler reads this to set the HTTP response status, keeping HTTP concerns out of the service layer while still allowing precise status codes.

---

## Trade-offs

**In-memory store.** Data lives in a module-level array and is lost on restart. This was a deliberate choice to keep the project self-contained with zero infrastructure dependencies. The service interface is database-agnostic by design, so migration to Postgres or MongoDB is a service-layer swap.

**No authentication.** All endpoints are open. Adding auth (JWT, session) was out of scope but the middleware chain has a natural insertion point — a `requireAuth` middleware between `rateLimiter` and the route handlers in `app.js`.

**Single Socket.IO room.** All events broadcast to every connected client. For a multi-tenant or multi-user system this would need room-based broadcasting (e.g. `io.to(workspaceId).emit(...)`).

**Rate limiter is global, not per-route.** A single limiter covers all routes equally. In practice you'd want stricter limits on write endpoints and looser limits (or none) on the health check.

**No input sanitisation beyond trimming.** Titles and descriptions are trimmed but not sanitised against XSS or injection. Safe at this layer since there's no HTML rendering or SQL, but worth hardening if the data is ever passed to a renderer or a DB without a parameterised query layer.

---

## Production Improvements

- **Persistent database** — Replace the in-memory store with PostgreSQL (via Prisma or Knex) or MongoDB. Add a migration strategy.
- **Authentication & authorisation** — JWT-based auth middleware with role-based access (e.g. only task owners can delete).
- **Input validation** — Add a schema validation library (Zod or Joi) on incoming request bodies for consistent, typed validation with clear error messages.
- **Pagination cursor** — Replace offset pagination with cursor-based pagination to avoid skipped/duplicated records under concurrent writes.
- **Socket.IO rooms** — Scope broadcasts to workspaces or users rather than broadcasting to all connections globally.
- **Horizontal scaling** — Socket.IO needs a Redis adapter (`@socket.io/redis-adapter`) when running multiple instances behind a load balancer, so WebSocket state is shared across nodes.
- **File-based log transport** — Add a Winston file transport with daily rotation (`winston-daily-rotate-file`) and ship to a log aggregator.
- **Metrics** — Expose a `/metrics` endpoint (Prometheus format) for request rate, error rate, and latency. Instrument with `prom-client`.
- **Request ID tracing** — Attach a `X-Request-Id` header on each request and thread it through logger calls for distributed tracing.
- **Graceful Socket.IO shutdown** — The current `SIGTERM` handler closes the HTTP server but doesn't explicitly close Socket.IO connections. Call `io.close()` before `httpServer.close()` to cleanly disconnect clients.
- **CI/CD** — Add a GitHub Actions pipeline: lint → test → build Docker image → push to registry → deploy.
- **Secrets management** — Replace `.env` files in production with a secrets manager (AWS Secrets Manager, HashiCorp Vault).
