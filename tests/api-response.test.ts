import assert from "node:assert/strict";
import test from "node:test";
import { readApiResponse } from "../src/lib/api-response";

test("empty deployment failures show the HTTP status", async () => {
  await assert.rejects(
    readApiResponse(new Response(null, { status: 500 })),
    /HTTP 500/,
  );
});

test("HTML platform failures do not show a JSON parsing error", async () => {
  await assert.rejects(
    readApiResponse(new Response("<html>Unavailable</html>", { status: 502 })),
    /HTTP 502/,
  );
});

test("API errors retain their useful message", async () => {
  await assert.rejects(
    readApiResponse(
      Response.json({ error: "Please sign in again." }, { status: 401 }),
    ),
    /Please sign in again/,
  );
});

test("successful JSON responses are returned", async () => {
  assert.deepEqual(
    await readApiResponse(Response.json({ day: "2026-12-09" })),
    { day: "2026-12-09" },
  );
});
