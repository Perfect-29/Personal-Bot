import assert from "node:assert/strict";
import test from "node:test";
import { containsCredentialLikeText, isCredentialFileName } from "../src/attachmentSafety.js";

test("attachment checks reject credential files and common secret formats", () => {
  assert.equal(isCredentialFileName(".env"), true);
  assert.equal(isCredentialFileName(".env.production"), true);
  assert.equal(isCredentialFileName("private.pem"), true);
  assert.equal(isCredentialFileName("example.py"), false);
  assert.equal(containsCredentialLikeText("API_KEY = 'this-is-a-secret-value'"), true);
  assert.equal(containsCredentialLikeText("-----BEGIN PRIVATE KEY-----"), true);
  assert.equal(containsCredentialLikeText("def add(a, b): return a + b"), false);
});
