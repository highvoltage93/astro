import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import { reviewInput, registerClientReviewRoutes } from "../src/clients/reviews";

const input = { verdict: "uncertain", notes: "", windowDays: 7, timezone: "UTC", eventRevision: 2, revision: 0 };
test("review inputs reject unsupported windows and injected ownership", () => {
  assert.ok(reviewInput.safeParse(input).success);
  for (const patch of [{ windowDays: 8 }, { revision: -1 }, { eventRevision: 0 }, { timezone: "invalid" }, { verdict: "yes" }, { ownerUserId: "foreign" }]) {
    assert.equal(reviewInput.safeParse({ ...input, ...patch }).success, false);
  }
});

test("review writes require ownership, linked forecast, current event and review revisions", async () => {
  type Deps = NonNullable<Parameters<typeof registerClientReviewRoutes>[1]>;
  for (const scenario of ["foreign", "unlinked", "changed-event", "changed-review", "new", "existing"] as const) {
    let writes = 0;
    const tx = {
      clientEvent: { findFirst: async ({ where }: { where: unknown }) => {
        assert.deepEqual(where, { id: "event", clientId: "client", client: { ownerUserId: "owner" } });
        return scenario === "foreign" ? null : { revision: scenario === "changed-event" ? 3 : 2 };
      } },
      savedForecast: { findFirst: async ({ where }: { where: unknown }) => {
        assert.deepEqual(where, { id: "forecast", ownerUserId: "owner", kind: { not: "synastry" }, clientLinks: { some: { clientId: "client" } } });
        return scenario === "unlinked" ? null : { id: "forecast" };
      } },
      clientEventReview: {
        findUnique: async () => scenario === "changed-review" || scenario === "existing" ? { revision: 1 } : null,
        create: async () => { writes++; return { revision: 1 }; },
        update: async () => { writes++; return { revision: 2 }; }
      }
    };
    const app = Fastify();
    await registerClientReviewRoutes(app, {
      database: { ...tx, $transaction: async (callback: (value: typeof tx) => Promise<unknown>) => callback(tx) } as unknown as Deps["database"],
      authenticate: (async () => ({ id: "owner", role: "ADMIN" })) as Deps["authenticate"]
    });
    try {
      const response = await app.inject({ method: "PUT", url: "/client/events/event/reviews/forecast", payload: { ...input, revision: scenario === "existing" ? 1 : 0 } });
      const success = scenario === "new" || scenario === "existing";
      assert.equal(response.statusCode, success ? 200 : scenario === "foreign" || scenario === "unlinked" ? 404 : 409);
      assert.equal(writes, success ? 1 : 0);
    } finally { await app.close(); }
  }
});
