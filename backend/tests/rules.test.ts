import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canViewAward,
  computeResults,
  nomineeIdentityKey,
  resultsVisible,
} from "../src/domain/rules.js";

test("visitor sees public awards only", () => {
  assert.equal(canViewAward(true, null), true);
  assert.equal(canViewAward(false, null), false);
  assert.equal(canViewAward(false, "PARTICIPANT"), true);
  assert.equal(canViewAward(false, "ADMIN"), true);
});

test("results rank, percent and ties", () => {
  const ranked = computeResults([
    { nomineeId: "a", votes: 3 },
    { nomineeId: "b", votes: 3 },
    { nomineeId: "c", votes: 1 },
    { nomineeId: "d", votes: 0 },
  ]);
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[0].tied, true);
  assert.equal(ranked[1].rank, 1);
  assert.equal(ranked[2].rank, 3);
  assert.equal(ranked[2].percent, 14.3);
  assert.equal(ranked[3].rank, 4);
});

test("results with no votes do not divide by zero", () => {
  const ranked = computeResults([{ nomineeId: "a", votes: 0 }]);
  assert.equal(ranked[0].percent, 0);
});

test("duplicate nomination identity is normalized", () => {
  assert.equal(nomineeIdentityKey("u1", null), "user:u1");
  assert.equal(nomineeIdentityKey(null, "  Zé "), nomineeIdentityKey(null, "zé"));
});

test("hidden results stay hidden while voting is open, except for admin", () => {
  assert.equal(resultsVisible(true, true, "PARTICIPANT"), false);
  assert.equal(resultsVisible(true, true, null), false);
  assert.equal(resultsVisible(true, true, "ADMIN"), true);
  // locked on the server until the admin releases, even after voting closes
  assert.equal(resultsVisible(true, false, "PARTICIPANT"), false);
  assert.equal(resultsVisible(false, true, "PARTICIPANT"), false);
  assert.equal(resultsVisible(true, false, "PARTICIPANT", true), true);
  assert.equal(resultsVisible(false, true, "PARTICIPANT", true), true);
  assert.equal(resultsVisible(true, true, "PARTICIPANT", true), false);
});

import { effectiveVotingOpen } from "../src/domain/rules.js";

test("voting is open by default and closes manually or by deadline", () => {
  const now = new Date("2026-12-26T19:00:00Z");
  assert.equal(effectiveVotingOpen(null, now), true);
  assert.equal(effectiveVotingOpen({ votingOpen: true, votingClosesAt: null }, now), true);
  assert.equal(effectiveVotingOpen({ votingOpen: false, votingClosesAt: null }, now), false);
  assert.equal(
    effectiveVotingOpen({ votingOpen: true, votingClosesAt: new Date("2026-12-26T20:00:00Z") }, now),
    true,
  );
  assert.equal(
    effectiveVotingOpen({ votingOpen: true, votingClosesAt: new Date("2026-12-26T18:00:00Z") }, now),
    false,
  );
});
