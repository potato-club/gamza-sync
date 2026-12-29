import assert from "node:assert/strict";
import { test } from "node:test";
import { popupStatus } from "../extension/popup/popup-status.js";

const failed = { title: "글", message: "서버 오류", isSending: false };
const sending = { ...failed, isSending: true };
const headline = (state) =>
  popupStatus({ login: "in", waiting: [], hasRecent: true, ...state }).headline;

test("보낸 글이 있고 남은 글이 없으면 모두 등록했다고 알린다", () => {
  assert.equal(headline({}), "모두 등록했습니다");
});

test("아직 보낸 글이 없으면 모두 등록했다고 하지 않는다", () => {
  assert.equal(headline({ hasRecent: false }), "보낼 준비가 됐습니다");
});

test("보내지 못한 글의 개수를 알린다", () => {
  assert.equal(headline({ waiting: [failed] }), "글 1개를 보내지 못했습니다");
  assert.equal(headline({ waiting: [failed, failed] }), "글 2개를 보내지 못했습니다");
});

test("보내는 중인 글은 보내지 못한 글로 세지 않는다", () => {
  assert.equal(headline({ waiting: [sending] }), "글을 보내는 중입니다");
  assert.equal(headline({ waiting: [sending, failed] }), "글 1개를 보내지 못했습니다");
});

test("로그아웃이면 보내지 못한 글이 있어도 로그인부터 알린다", () => {
  assert.equal(headline({ login: "out", waiting: [failed] }), "로그인이 필요합니다");
});

test("로그인을 확인하는 중이거나 확인하지 못하면 모두 등록했다고 하지 않는다", () => {
  assert.equal(headline({ login: "checking" }), "확인하는 중입니다");
  assert.equal(headline({ login: "unknown" }), "로그인을 확인하지 못했습니다");
});

test("로그인을 확인하지 못해도 보내지 못한 글은 알린다", () => {
  assert.equal(headline({ login: "unknown", waiting: [failed] }), "글 1개를 보내지 못했습니다");
});
