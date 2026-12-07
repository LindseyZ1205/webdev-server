# Web Development — A6 MongoDB server

Express / TypeScript companion to Yingzi Zhang's `webdev-client`, branch `ch6`. Kambaz users, courses, modules, assignments, enrollments, Lab 6 todos, and login sessions are stored in MongoDB. There is no in-memory substitute when MongoDB is unavailable. The existing Lab 5 examples remain available and retain their original instructional in-memory behavior.

## Run locally

```sh
npm ci
cp .env.example .env
# Set DATABASE_CONNECTION_STRING to a running local MongoDB or an Atlas database.
# Set a private SESSION_SECRET. Do not commit .env or paste the URI into public code.
npm run dev
# or npm start
```

The default port is 4000. Set the client's `NEXT_PUBLIC_HTTP_SERVER=http://localhost:4000`. `CLIENT_URL` is a comma-separated list of exact frontend origins. `DATABASE_CONNECTION_STRING` is required; startup fails clearly rather than falling back to arrays. `/lab6/status` reports connection/configuration booleans and the database name, never the URI or credentials.

## Storage and sample records

- `_id` and course/user foreign keys stay strings to match the existing client and textbook seed files.
- Schemas validate roles, names, points, and required fields. Usernames and `(user, course)` enrollments have unique indexes.
- First startup seeds empty collections, then records completion in `seed_metadata`. Later restarts do not overwrite changes or recreate deleted examples. Never run this classroom application against an unrelated database.
- Passwords are stored as salted scrypt hashes and omitted from every user response. When original textbook demo users were imported with their original plain-string passwords, startup migrates only those exact username/password matches to hashes without resetting profile edits. Other legacy import formats require a deliberate migration; they are not silently rewritten.
- `connect-mongo` stores sessions in MongoDB. Keep `SESSION_SECRET` unchanged to preserve valid logins across server restarts.
- Deleting a course also removes its modules, assignments, and enrollments. Deleting a user removes only that user's account and enrollments.

Fictional textbook demo accounts (do not enter real passwords or private information):

| Username | Demo password | Role |
| --- | --- | --- |
| `iron_man` | `stark123` | STUDENT |
| `teaching_assistant` | `ta123` | TA |
| `nick_fury` | `fury123` | FACULTY |
| `admin` | `admin123` | ADMIN |

## API

- Lab 6 connection: `GET /lab6/status`.
- Lab 6 todos: `GET/POST /lab6/todos`, `GET/PUT/DELETE /lab6/todos/:todoId`, and `GET /lab6/todos?completed=true` (or `false`). These are public textbook exercise records.
- Accounts: `POST /api/users/signup`, `POST /api/users/signin`, `GET /api/users/profile`, `POST /api/users/signout`.
- Users: `GET/POST /api/users`, `GET/PUT/DELETE /api/users/:userId`. Staff list queries support `?role=TA`, `?name=alex`, or both, with case-insensitive partial first/last name matching.
- Courses: `GET/POST /api/courses`, `GET/PUT/DELETE /api/courses/:courseId`; the existing `POST /api/users/current/courses` also enrolls the creating faculty member.
- Modules: `GET/POST /api/courses/:courseId/modules`, `PUT/DELETE /api/modules/:moduleId`.
- Assignments: `GET/POST /api/courses/:courseId/assignments`, `GET/PUT/DELETE /api/assignments/:assignmentId`.
- Enrollments: `GET /api/enrollments`, `GET /api/users/:userId/courses`, `POST/DELETE /api/users/:userId/courses/:courseId`, and `GET /api/courses/:courseId/users`. Use `current` for the logged-in user.

Kambaz course/module/assignment reads are public. Editing them requires a faculty or admin session. Users must sign in for account/enrollment APIs; students and TAs cannot edit another account or enrollment. Public signup always creates a STUDENT, even if the payload requests ADMIN. Faculty/admin users can manage users; the client exposes the Users management screen to ADMIN. In protected mode, a user cannot change their own role or delete their own account.

## Checks

```sh
npm run typecheck
npm test
```

Tests start a real temporary `mongod` using `mongodb-memory-server`, with an isolated test database. The first run may download the MongoDB binary. They do not use your `.env` Atlas connection. Checks cover existing A5 routes, validation, sessions/role restrictions, course scoping and dependent deletion, Lab 6 CRUD/filtering, user role/name queries, password hashing, and data/session persistence after closing and recreating the API and reconnecting to MongoDB. This is an actual database integration check, not an array mock.

## Optional isolated public classroom demo

The default is protected mode: leave `A6_PUBLIC_DEMO` unset or `false`. All existing staff/session rules above apply.

For the Chapter 6 public CRUD exercises, a separately deployed A6 demonstration may explicitly use `A6_PUBLIC_DEMO=true`. This changes access, not storage: anonymous visitors may read, create, update, and delete the fictional classroom users, courses, modules, assignments, and explicit-ID enrollments. Names are not inspected for grading prefixes, and all operations go through the same Mongo schemas and DAOs. Passwords stay hashed and are never returned. The mode is visible at `/lab6/status` as `publicDemo: true`.

The server refuses this mode unless the URI selects the dedicated **`kambaz_a6_public_demo`** database. Do not point it at the normal `kambaz` database or the A5 deployment. Seed it only with fictional examples, never real student data, private contact details, or reused passwords. Anyone can change or remove demo records, including demo user credentials. The UI and documentation must clearly identify this as a public classroom demonstration.

`/api/users/profile` and every `/api/users/current/...` operation still require a real signed-in session. An anonymous course creation does not enroll a fake user. Signup/signin issue real sessions; signup always creates a STUDENT. In public demo mode, deleting the signed-in demo account also destroys that real session; in protected mode, self-deletion remains denied. CORS, input validation, identity/course immutability, and database persistence remain enabled in both modes.

Activation requires explicit approval to expose this disposable demo data. Prepare and test the code first; only then change the A6 service's URI database and enable the flag. Tests run both modes in separate temporary MongoDB instances and verify the isolation guard, anonymous CRUD, unchanged protected-mode restrictions, and absence of fabricated current-user identities.

## Deploy

Create a **new** Render web service from branch `ch6`; do not replace the A5 service. Build: `npm ci`. Start: `npm start`. Use a free instance if offered. Configure these private host settings:

- `DATABASE_CONNECTION_STRING`: Atlas URI including the database name; only on the server.
- `SERVER_ENV=production`.
- `CLIENT_URL`: the exact public Vercel `ch6` preview origin; multiple explicit origins may be comma-separated.
- `SESSION_SECRET`: a long random value, never committed.
- `PORT`: provided by Render.

Allow the hosting service to reach Atlas through Atlas Network Access. Set the client `NEXT_PUBLIC_HTTP_SERVER` to the new server's HTTPS origin and rebuild. Verify `/lab6/status`, CRUD persistence, sign-in, and browser flows against that public deployment before submitting the client's GitHub and branch-preview links at [Kambaz A6](https://kambaz.dev/assignments/a6).

Production cookies are `HttpOnly`, `Secure`, and `SameSite=None` for Vercel-to-Render requests. The client sends credentials. Browser third-party-cookie restrictions can affect cross-site login; validate the deployed flow rather than assuming it works from an API-only check.

Implementation assistance: OpenAI Codex helped draft and check this implementation. The seed course content came from the existing classroom project. This does not claim that generated code was independently authored or reviewed by the student.
