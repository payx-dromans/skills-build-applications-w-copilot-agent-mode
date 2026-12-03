# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Keep React route components in `src/components`, use the shared `src/api/client.ts` for API requests, and represent loading, empty, success, and error states separately with accessible status and alert elements.
- Logic tier decision: Keep Express routes under `/api/` thin, validate request IDs and required fields in route or service entry points, and implement persisted behavior in explicit service functions with deliberate 4xx responses.
- Data tier decision: Define required fields and relationships in Mongoose schemas, centralize MongoDB connection setup in the shared database configuration, and make seed operations stable with upserts and user/team reconciliation.
- Activity tracking approach: Validate submitted user and team IDs and existence, compute positive points from activity type and minutes, persist `occurredAt`, and expose matching list/create service results through `/api/activities`.
- Team management approach: Require a team name and mascot, default members to an empty array, validate submitted member IDs, and preserve the submitted name and mascot in create/list responses.
- Leaderboard approach: Aggregate activity points by team in one data operation, sort descending, and assign 1-based ranks in the service response.
- Workout suggestions approach: Match the user by encoded email, derive a focus from the user's fitness goal or recent activity, filter workout records to that focus, and return explanations for the selected suggestions.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`; baseline: 4 schema/seed contract failures plus 1 passing test. Failures mean required Mongoose fields and stable demo reconciliation are incomplete.
- API command: `npm run test:api --prefix octofit-tracker/backend`; baseline: 4 failures. The 501 responses and empty or incorrect activity, team, leaderboard, and workout behavior identify the thin-service implementation work.
- Frontend command: `npm test --prefix octofit-tracker/frontend`; baseline: 15 failures. Failures cover missing route rendering plus loading, empty, success, and error state behavior.
- Backend build command: `npm run build --prefix octofit-tracker/backend`; run after data and API implementation to catch type and module errors.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`; run after presentation implementation to verify TypeScript and the Vite production build.
