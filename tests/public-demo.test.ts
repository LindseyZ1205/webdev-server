import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { Express } from "express";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import createApp from "../app";
import { connectDatabase, disconnectDatabase } from "../Kambaz/Database/connection";
import { assertDemoDatabase, PUBLIC_DEMO_DATABASE } from "../Kambaz/demo";

let mongo: MongoMemoryServer, app: Express, server: Server, base: string;
before(async () => {
  process.env.A6_PUBLIC_DEMO = "true";
  process.env.SERVER_ENV = "development";
  process.env.SESSION_SECRET = "public-demo-test-only";
  mongo = await MongoMemoryServer.create();
  process.env.DATABASE_CONNECTION_STRING = mongo.getUri(PUBLIC_DEMO_DATABASE);
  await connectDatabase();
  app = createApp(); server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  if (app) await app.locals.sessionStore.close();
  await disconnectDatabase();
  if (mongo) await mongo.stop();
});
async function api(path: string, method = "GET", payload?: unknown, cookie?: string) {
  const response = await fetch(base + path, {
    method, headers: { ...(payload === undefined ? {} : { "Content-Type": "application/json" }), ...(cookie ? { Cookie: cookie } : {}) },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  const raw = await response.text();
  return { status: response.status, data: response.headers.get("content-type")?.includes("json") ? JSON.parse(raw) : raw,
    cookie: response.headers.get("set-cookie")?.split(";")[0] };
}

test("Public demo requires its isolated database and declares the mode", async () => {
  assert.throws(() => assertDemoDatabase("kambaz"), /isolated/);
  assert.throws(() => assertDemoDatabase("another_database"), /isolated/);
  assert.doesNotThrow(() => assertDemoDatabase(PUBLIC_DEMO_DATABASE));
  const status = (await api("/lab6/status")).data;
  assert.equal(status.publicDemo, true); assert.equal(status.mongo, true);
  assert.equal(status.database, PUBLIC_DEMO_DATABASE);
});

test("Anonymous classroom CRUD stores real documents without impersonating a user", async () => {
  const users = await api("/api/users?role=FACULTY&name=Fur");
  assert.equal(users.status, 200); assert.equal(users.data[0].username, "nick_fury");
  assert.equal(users.data[0].password, undefined);
  const createdUser = await api("/api/users", "POST", { username: "anonymous-example", password: "fictional-example", firstName: "Example", lastName: "Learner", role: "STUDENT" });
  assert.equal(createdUser.status, 201); assert.equal(createdUser.cookie, undefined);
  const uid = createdUser.data._id;
  assert.equal(createdUser.data.password, undefined);
  assert.ok((await mongoose.connection.db!.collection("users").findOne({ username: "anonymous-example" }))!.password.startsWith("scrypt$"));
  assert.equal((await api(`/api/users/${uid}`)).data.firstName, "Example");
  assert.equal((await api(`/api/users/${uid}`, "PUT", { lastName: "Updated" })).data.lastName, "Updated");
  const course = await api("/api/courses", "POST", { name: "Public classroom course" });
  assert.equal(course.status, 201); assert.equal(course.cookie, undefined);
  const cid = course.data._id;
  assert.ok(!(await api("/api/enrollments")).data.some((item: { course: string }) => item.course === cid));
  assert.equal((await api(`/api/courses/${cid}`, "PUT", { name: "Renamed classroom course" })).status, 200);
  assert.equal((await api(`/api/courses/${cid}`)).data.name, "Renamed classroom course");
  const module = await api(`/api/courses/${cid}/modules`, "POST", { name: "Public module", course: "1234" });
  assert.equal(module.status, 201); assert.equal(module.data.course, cid);
  const mid = module.data._id;
  assert.equal((await api(`/api/modules/${mid}`, "PUT", { name: "Updated module", course: "1234" })).data.course, cid);
  assert.ok((await api(`/api/courses/${cid}/modules`)).data.some((item: { _id: string; name: string }) => item._id === mid && item.name === "Updated module"));
  assert.ok(!(await api("/api/courses/1234/modules")).data.some((item: { _id: string }) => item._id === mid));
  const assignment = await api(`/api/courses/${cid}/assignments`, "POST", { title: "Public assignment", course: "1234" });
  assert.equal(assignment.status, 201); assert.equal(assignment.data.course, cid);
  const aid = assignment.data._id;
  assert.equal((await api(`/api/assignments/${aid}`, "PUT", { title: "Updated assignment", points: 25, course: "1234" })).data.course, cid);
  assert.equal((await api(`/api/assignments/${aid}`)).data.points, 25);
  assert.ok(!(await api("/api/courses/1234/assignments")).data.some((item: { _id: string }) => item._id === aid));
  const first = await api(`/api/users/${uid}/courses/${cid}`, "POST", {});
  assert.equal(first.status, 200);
  assert.equal((await api(`/api/users/${uid}/courses/${cid}`, "POST", {})).data._id, first.data._id);
  assert.ok((await api(`/api/courses/${cid}/users`)).data.some((user: { _id: string; password?: string }) => user._id === uid && user.password === undefined));
  assert.ok((await api(`/api/users/${uid}/courses`)).data.some((item: { _id: string }) => item._id === cid));
  assert.equal((await api(`/api/users/${uid}/courses/${cid}`, "DELETE")).status, 200);
  assert.ok(!(await api(`/api/courses/${cid}/users`)).data.some((user: { _id: string }) => user._id === uid));
  assert.equal((await api(`/api/modules/${mid}`, "DELETE")).status, 200);
  assert.equal((await api(`/api/courses/${cid}/modules`)).data.length, 0);
  assert.equal((await api(`/api/assignments/${aid}`, "DELETE")).status, 200);
  assert.equal((await api(`/api/assignments/${aid}`)).status, 404);
  assert.equal((await api(`/api/courses/${cid}`, "DELETE")).status, 200);
  assert.equal((await api(`/api/courses/${cid}`)).status, 404);
  assert.equal((await api(`/api/users/${uid}`, "DELETE")).status, 200);
  assert.equal((await api(`/api/users/${uid}`)).status, 404);
});

test("Anonymous demo requests never receive a profile or a current-user identity", async () => {
  const cases: [string, string, unknown?][] = [
    ["/api/users/profile", "GET"], ["/api/users/current", "GET"],
    ["/api/users/current", "PUT", { firstName: "No actor" }], ["/api/users/current", "DELETE"],
    ["/api/users/current/courses", "GET"], ["/api/users/current/courses", "POST", { name: "No actor" }],
    ["/api/users/current/courses/", "POST", { name: "No actor" }],
    ["/API/USERS/CURRENT/COURSES", "POST", { name: "No actor" }],
    ["/api/users/current/courses/1234", "POST", {}], ["/api/users/current/courses/1234", "DELETE"],
  ];
  for (const [path, method, payload] of cases) {
    const response = await api(path, method, payload);
    assert.equal(response.status, 401, `${method} ${path}`);
    assert.equal(response.cookie, undefined);
  }
  assert.equal((await api("/api/courses", "POST", { name: "   " })).status, 400);
  assert.equal((await api("/api/courses/missing/modules", "POST", { name: "Missing course" })).status, 404);
});

test("Demo signup still creates a genuine student session and denies self role elevation", async () => {
  const signup = await api("/api/users/signup", "POST", { username: "session-example", password: "example-password", role: "ADMIN" });
  assert.equal(signup.status, 201); assert.equal(signup.data.role, "STUDENT"); assert.ok(signup.cookie);
  const cookie = signup.cookie!, uid = signup.data._id;
  assert.equal((await api("/api/users/profile", "GET", undefined, cookie)).data._id, uid);
  assert.equal((await api("/api/users/current", "PUT", { firstName: "Signed in", role: "ADMIN" }, cookie)).data.role, "STUDENT");
  assert.equal((await api("/api/users/signup", "POST", { username: "session-example", password: "duplicate" })).status, 400);
  assert.equal((await api(`/api/users/${uid}`, "DELETE", undefined, cookie)).status, 200);
  assert.equal((await api("/api/users/profile", "GET", undefined, cookie)).status, 401);
  assert.equal((await api(`/api/users/${uid}`)).status, 404);
});
