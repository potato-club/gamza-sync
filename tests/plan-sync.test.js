import assert from "node:assert/strict";
import { test } from "node:test";
import { planSync } from "../extension/background/plan-sync.js";

const publicPost = { is_temp: false, is_private: false };
const draft = { is_temp: true, is_private: false };
const privatePost = { is_temp: false, is_private: true };

// velog에 저장된 글 하나(writePost면 isNew)와 확장이 기억하는 목록으로 판단한다.
const plan = (post, { isNew = false, unsent = [], sent = {} } = {}) =>
  planSync({ id: "abc", isNew, post }, { unsent, sent });

test("임시저장 없이 바로 공개한 새 글은 보낸다", () => {
  assert.deepEqual(plan(publicPost, { isNew: true }), { send: true, unsent: [] });
});

test("아직 안 보낸 글을 공개하면 보내고 목록에서 뺀다", () => {
  assert.deepEqual(plan(publicPost, { unsent: ["abc", "other"] }), {
    send: true,
    unsent: ["other"],
  });
});

test("목록에 없는 글의 수정은 보내지 않는다", () => {
  assert.deepEqual(plan(publicPost, { unsent: ["other"] }), { send: false, unsent: ["other"] });
});

test("이미 보낸 글은 비공개였다가 다시 공개해도 보내지 않는다", () => {
  assert.equal(plan(publicPost, { unsent: ["abc"], sent: { abc: 7 } }).send, false);
});

test("임시저장한 글은 보내지 않고 목록에 한 번만 적어 둔다", () => {
  assert.deepEqual(plan(draft, { isNew: true, unsent: ["other"] }), {
    send: false,
    unsent: ["other", "abc"],
  });
  assert.deepEqual(plan(draft, { unsent: ["abc"] }), { send: false, unsent: ["abc"] });
});

test("비공개로 발행한 글은 나중에 공개할 때 보낸다", () => {
  const { send, unsent } = plan(privatePost, { unsent: ["abc"] });
  assert.equal(send, false);
  assert.equal(plan(publicPost, { unsent }).send, true);
});

test("발행한 직후의 수정은 다시 보내지 않는다", () => {
  const { unsent } = plan(publicPost, { unsent: ["abc"] });
  assert.equal(plan(publicPost, { unsent }).send, false);
});
