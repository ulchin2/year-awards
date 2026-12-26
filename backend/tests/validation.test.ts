import { test } from "node:test";
import assert from "node:assert/strict";
import { httpsUrl } from "../src/validation.js";

test("image urls must be https", () => {
  assert.equal(httpsUrl.safeParse("https://example.com/photo.png").success, true);
  assert.equal(httpsUrl.safeParse("http://example.com/photo.png").success, false);
  assert.equal(httpsUrl.safeParse("javascript:alert(1)").success, false);
  assert.equal(httpsUrl.safeParse("data:text/html,hi").success, false);
  assert.equal(httpsUrl.safeParse("not a url").success, false);
});
