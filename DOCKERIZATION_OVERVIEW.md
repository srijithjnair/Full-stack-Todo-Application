# How Dockerization works in this application

## The cycle

- **What we tried to implement:** Build and run the Todo frontend, API, and
  PostgreSQL database as separate Docker services, with a one-time database
  migration step.
- **Why:** Each part has its own job and runtime, while Docker Compose gives
  them a repeatable way to start and communicate together.
- **Files:** [`docker-compose.yml`](./docker-compose.yml),
  [`backend/Dockerfile`](./backend/Dockerfile), and
  [`frontend/Dockerfile`](./frontend/Dockerfile).

## How it runs, in order

1. **Build the images**
   - **What:** Docker installs each app's dependencies, builds it, and prepares
     a runtime image.
   - **Why:** The containers can run without relying on packages installed on
     the developer's computer.
   - **Files:** [`backend/Dockerfile`](./backend/Dockerfile) builds the API;
     [`frontend/Dockerfile`](./frontend/Dockerfile) builds the website.

2. **Start PostgreSQL**
   - **What:** Compose starts the database and waits for its health check.
   - **Why:** Later steps need PostgreSQL to accept connections, not merely
     have its container process started. Its named volume keeps data when the
     container is replaced.
   - **File:** [`docker-compose.yml`](./docker-compose.yml), `postgres`
     service and `postgres_data` volume.

3. **Apply database migrations**
   - **What:** A one-time container runs Prisma's `migrate deploy`.
   - **Why:** The database structure must be up to date before the API uses it.
   - **Files:** [`docker-compose.yml`](./docker-compose.yml), `migrate`
     service; [`backend/Dockerfile`](./backend/Dockerfile), builder stage;
     Prisma schema and migrations under [`backend/prisma/`](./backend/prisma/).

4. **Start the API**
   - **What:** The backend container runs the compiled NestJS server and
     connects to PostgreSQL using the Compose service name `postgres`.
   - **Why:** The API handles application requests and reads or writes data.
   - **Files:** [`backend/Dockerfile`](./backend/Dockerfile) and
     [`docker-compose.yml`](./docker-compose.yml), `backend` service.

5. **Start the website and serve requests**
   - **What:** The frontend container runs Next.js; the browser loads the
     website and calls the API at the configured URL.
   - **Why:** The website and API can be built and operated separately.
   - **Files:** [`frontend/Dockerfile`](./frontend/Dockerfile),
     [`frontend/next.config.ts`](./frontend/next.config.ts), and
     [`docker-compose.yml`](./docker-compose.yml), `frontend` service.

## Files at a glance

- [`docker-compose.yml`](./docker-compose.yml) — describes the services,
  their startup order, host ports, configuration, and persistent database
  volume.
- [`backend/Dockerfile`](./backend/Dockerfile) — builds the API, generates
  Prisma Client for Linux, then runs the compiled app with production
  dependencies.
- [`frontend/Dockerfile`](./frontend/Dockerfile) — builds the Next.js
  standalone app and runs it in a smaller production stage.
- [`backend/.dockerignore`](./backend/.dockerignore) and
  [`frontend/.dockerignore`](./frontend/.dockerignore) — keep local
  dependencies, build output, environment files, and other unnecessary files
  out of the Docker build context.
- [`frontend/next.config.ts`](./frontend/next.config.ts) — enables the
  standalone output that the frontend runtime image copies.
- [`backend/prisma/schema.prisma`](./backend/prisma/schema.prisma) — defines
  the database models and Prisma engine target needed by the Linux container.
- `package.json`, lockfiles, and `backend/tsconfig.json` — provide dependency
  versions and build scripts/configuration used by the Dockerfiles.

## Important address distinction

- **What:** Containers use service names such as `postgres` to contact one
  another, while the browser uses host-published URLs such as
  `http://localhost:3001` and `http://localhost:3000/api`.
- **Why:** `localhost` inside a container refers to that container, and the
  browser cannot resolve private Compose service names.
- **File:** [`docker-compose.yml`](./docker-compose.yml) sets up the service
  network and port mappings; the frontend API URL is supplied at build time.

The current Compose setup publishes the frontend, API, and database ports for
local use. It does not configure a public reverse proxy or production TLS.
Before exposing an application publicly, restrict direct database access,
configure public URLs and secrets, enable HTTPS through a trusted proxy or
load balancer, and set production mode deliberately.

## Mental model: the important Docker pieces

- **Image = recipe result; container = running copy.**
  - **What:** Docker builds an image from a Dockerfile. Compose creates
    containers from those images.
  - **Why it matters:** Images are reusable and containers are replaceable.
    If a container breaks, normally rebuild or recreate it rather than
    treating its writable filesystem as permanent storage.
  - **Here:** The backend and frontend each have their own Dockerfile; the
    database uses the PostgreSQL image directly.

- **Build time is different from run time.**
  - **What:** Build-time commands create the application artifacts in an
    image. Run-time settings configure a container when it starts.
  - **Why it matters:** A run-time environment variable cannot change code
    already compiled or bundled into an image.
  - **Here:** `NEXT_PUBLIC_API_URL` is passed as a build argument because
    Next.js may embed it into browser assets. Backend secrets and
    `DATABASE_URL` are provided when Compose starts the backend container.

- **A build context is the input folder for an image build.**
  - **What:** Compose sends the selected context directory to Docker, where
    Dockerfile `COPY` instructions can read it.
  - **Why it matters:** Sending `node_modules`, build output, or secret files
    can make builds slower, less portable, or unsafe.
  - **Here:** Compose uses `./backend` and `./frontend` as separate contexts;
    each `.dockerignore` filters unwanted files from its context.

- **Build stages separate making the app from running it.**
  - **What:** A multi-stage Dockerfile builds in one stage and copies only the
    needed output into a later stage.
  - **Why it matters:** The final image need not contain compilers, source
    files, or development-only packages that are unnecessary at runtime.
  - **Here:** The backend compiles TypeScript and generates Prisma Client in
    `builder`, then runs compiled JavaScript with production dependencies in
    `runtime`. The frontend builds Next.js, then runs its standalone output
    in `runner`.

## Health checks and startup dependencies

- **What is a health check?** It is a command the container platform runs
  repeatedly to ask whether a service is ready for its intended job. It is
  more useful than checking only whether the container process exists:
  PostgreSQL can have a running process while still initializing and unable
  to accept connections.
- **What does this health check test?** The `postgres` check runs
  `pg_isready -U todo -d todo`. A successful result means the PostgreSQL
  server is accepting connections. It does not verify application
  credentials, prove that every table exists, or test that the whole
  application works.
- **How often does it run here?** Docker runs the check every five seconds,
  allows five seconds for an attempt, and retries up to ten times. During
  startup, the container is `starting`; after a successful check it becomes
  `healthy`. If checks fail enough times, it becomes `unhealthy`.
- **Why wait for health?** Starting the migration command immediately when
  the database container is merely running can cause a connection-refused
  error. Waiting for database health reduces this startup race.
- **Where is this implemented?** In [`docker-compose.yml`](./docker-compose.yml),
  under `postgres.healthcheck`; `migrate.depends_on` uses
  `condition: service_healthy`.

Compose has different dependency conditions for different lifecycle needs:

- `service_healthy` means wait for the dependency's health check to succeed.
  The migration service uses this for PostgreSQL.
- `service_completed_successfully` means wait for a one-time task to exit
  with success. The backend uses this for the migration service, so the API
  starts only after the migrations finish successfully.
- `service_started` means only that the dependency's container has started.
  The frontend uses this for the backend. It does **not** guarantee that the
  API is ready to answer requests.

There is currently a health check only for PostgreSQL. The backend does not
define an API health check, and the frontend dependency therefore does not
wait for an API readiness signal. A health check can report status, but it
does not automatically repair application bugs or guarantee ongoing
availability. Applications should still handle a dependency becoming
temporarily unavailable after startup.

## Follow one request through the system

```text
Browser on the host
  | request 1: opens localhost:3001
  v
Frontend container (Next.js serves the page)

Browser JavaScript makes a separate request:
  | request 2: calls localhost:3000/api
  v
Backend container (NestJS API)
  | connects to postgres:5432 on Compose's private network
  v
PostgreSQL container
  | stores data in the mounted named volume
  v
Persistent database files
```

- **Ports connect two network sides.** In `"3000:3000"`, the first number is
  the host port and the second is the container port. Publishing the port
  lets a host/browser reach a service; it is not how containers find one
  another.
- **Compose service names are internal addresses.** The backend connects to
  the database using hostname `postgres` because Compose provides DNS for
  services on its network. `localhost` inside the backend would mean the
  backend container itself. The browser cannot resolve `postgres` or
  `backend`, so browser code uses a host/public URL instead.
- **The browser's API URL is not the database URL.** The browser talks HTTP
  to the API. Only the backend talks to PostgreSQL using its database
  connection string.
- **There is no reverse proxy in this local Compose file.** The browser
  reaches the frontend and API through their separately published ports.
  A production proxy/load balancer can provide one public HTTPS entry point
  and route requests privately to those services.

## Data, migrations, and replacing containers

- **Container filesystem:** Useful for the running process, but treat it as
  temporary. Recreating a container can discard changes written only inside
  that container.
- **Named volume:** Storage managed separately by Docker and mounted into a
  container. Here, `postgres_data` is mounted at PostgreSQL's data directory,
  so replacing the database container does not normally erase the database.
- **Migration:** A versioned change to the database structure. Prisma's
  `migrate deploy` applies migrations already included in the project; it
  does not create a new migration from schema edits.
- **One-time migration container:** The `migrate` service uses the backend
  builder image but overrides its normal start command with the migration
  command. It exits after doing its work; it is a setup task, not another
  always-running web service.
- **Stopping the stack:** `docker compose down` removes the containers and
  project network but ordinarily keeps the named volume. `docker compose
  down -v` also removes that volume and its database contents, so use it only
  when intentionally deleting local data.

In short: **images contain replaceable software; containers run that
software; Compose connects the containers; health checks help order startup;
and volumes preserve data that must outlive a container.**
