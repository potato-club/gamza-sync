import assert from "node:assert/strict";
import { test } from "node:test";
import { shouldSync } from "../extension/shared/should-sync.js";

test("공개 글은 보낸다", () => {
  assert.equal(shouldSync({ is_temp: false, is_private: false }), true);
});

test("임시저장 글은 보내지 않는다", () => {
  assert.equal(shouldSync({ is_temp: true, is_private: false }), false);
});

test("비공개 글은 보내지 않는다", () => {
  assert.equal(shouldSync({ is_temp: false, is_private: true }), false);
});
