import assert from "node:assert/strict";
import { test } from "node:test";
import { createRelogin } from "../extension/background/relogin.js";

const LOGIN_TAB = 5;

// 보낼 때마다 results를 차례로 돌려준다.
function setup(...results) {
  const sent = [];
  let opened = 0;
  let waiting;
  const relogin = createRelogin({
    send: async (id) => {
      sent.push(id);
      return results.shift();
    },
    openLogin: async () => {
      opened += 1;
      return LOGIN_TAB;
    },
    load: async () => waiting,
    save: async (value) => {
      waiting = value;
    },
  });
  return { relogin, sent, opened: () => opened, waiting: () => waiting };
}

test("GitHub 토큰 때문에 거절되면 로그인 탭을 열고 보낼 글을 기억한다", async () => {
  const { relogin, opened, waiting } = setup("github-login");
  assert.equal(await relogin.retry("abc"), "github-login");
  assert.equal(opened(), 1);
  assert.deepEqual(waiting(), { id: "abc", tabId: LOGIN_TAB });
});

for (const result of ["sent", "failed"]) {
  test(`다시 보낸 결과가 ${result}이면 로그인 탭을 열지 않는다`, async () => {
    const { relogin, opened } = setup(result);
    assert.equal(await relogin.retry("abc"), result);
    assert.equal(opened(), 0);
  });
}

test("로그인 탭에서 페이지가 열리면 기억한 글을 보내고 잊는다", async () => {
  const { relogin, sent, waiting } = setup("github-login", "sent");
  await relogin.retry("abc");
  assert.equal(await relogin.pageLoaded(LOGIN_TAB), "sent");
  assert.deepEqual(sent, ["abc", "abc"]);
  assert.equal(waiting(), undefined);
});

test("아직 로그인하지 않았으면 탭을 또 열지 않고 다음 페이지를 기다린다", async () => {
  const { relogin, opened } = setup("github-login", "github-login", "sent");
  await relogin.retry("abc");
  assert.equal(await relogin.pageLoaded(LOGIN_TAB), "github-login");
  assert.equal(await relogin.pageLoaded(LOGIN_TAB), "sent");
  assert.equal(opened(), 1);
});

test("보내는 도중 다음 페이지가 열려도 놓치지 않고 이어서 다시 보낸다", async () => {
  const { relogin, sent } = setup("github-login", "github-login", "sent");
  await relogin.retry("abc");
  const results = await Promise.all([
    relogin.pageLoaded(LOGIN_TAB),
    relogin.pageLoaded(LOGIN_TAB),
    relogin.pageLoaded(LOGIN_TAB),
  ]);
  assert.deepEqual(results, ["github-login", "sent", undefined]);
  assert.equal(sent.length, 3);
});

test("다른 이유로 실패하면 더 시도하지 않는다", async () => {
  const { relogin, sent } = setup("github-login", "failed");
  await relogin.retry("abc");
  await relogin.pageLoaded(LOGIN_TAB);
  await relogin.pageLoaded(LOGIN_TAB);
  assert.equal(sent.length, 2);
});

test("다른 탭에서 페이지가 열리면 보내지 않는다", async () => {
  const { relogin, sent } = setup("github-login");
  await relogin.retry("abc");
  await relogin.pageLoaded(LOGIN_TAB + 1);
  assert.equal(sent.length, 1);
});

test("로그인하지 않고 탭을 닫으면 기다리지 않는다", async () => {
  const { relogin, waiting } = setup("github-login");
  await relogin.retry("abc");
  await relogin.tabClosed(LOGIN_TAB + 1);
  assert.notEqual(waiting(), undefined);
  await relogin.tabClosed(LOGIN_TAB);
  assert.equal(waiting(), undefined);
});
