import type { Request } from "express";

export const PUBLIC_DEMO_DATABASE = "kambaz_a6_public_demo";
export function publicDemoConfigured() { return process.env.A6_PUBLIC_DEMO === "true"; }
export function assertDemoDatabase(databaseName: string) {
  if (publicDemoConfigured() && databaseName !== PUBLIC_DEMO_DATABASE) {
    throw new Error(`A6_PUBLIC_DEMO requires the isolated ${PUBLIC_DEMO_DATABASE} database`);
  }
}
// The mode is captured when the app is created, never inferred from a caller or record name.
export function isPublicDemo(req: Request) { return req.app.locals.publicDemo === true; }
