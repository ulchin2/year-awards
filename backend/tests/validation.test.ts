import { test } from "node:test";
import assert from "node:assert/strict";
import { imageUrl } from "../src/validation.js";

test("image urls must be https or an uploaded data image", () => {
  assert.equal(imageUrl.safeParse("https://example.com/photo.png").success, true);
  assert.equal(imageUrl.safeParse("data:image/jpeg;base64,/9j/4AAQSkZJRg==").success, true);
  assert.equal(imageUrl.safeParse("data:image/png;base64,iVBORw0KGgo=").success, true);
  assert.equal(imageUrl.safeParse("http://example.com/photo.png").success, false);
  assert.equal(imageUrl.safeParse("javascript:alert(1)").success, false);
  assert.equal(imageUrl.safeParse("data:text/html,hi").success, false);
  assert.equal(imageUrl.safeParse("data:image/svg+xml;base64,PHN2Zz4=").success, false);
  assert.equal(imageUrl.safeParse("not a url").success, false);
});

test("uploaded photos have a size cap", () => {
  const huge = "data:image/jpeg;base64," + "A".repeat(1_500_001);
  assert.equal(imageUrl.safeParse(huge).success, false);
});
