import assert from "node:assert/strict";
import { test } from "node:test";
import { createSync } from "../extension/background/sync.js";

const post = (changes) => ({
  title: "제목",
  body: "본문",
  tags: [],
  is_temp: false,
  is_private: false,
  ...changes,
});
const publish = (changes, isNew = true) => ({
  id: "abc",
  isNew,
  url: "https://velog.io/@me/글",
  post: post(changes),
});
const failWith = (code) => async () => {
  throw Object.assign(new Error("이유"), { code });
};

// 저장 공간은 저장할 때마다 복사해 둔다. deliver는 차례로 부를 가짜 전송이고,
// 받은 글을 delivered에 남긴다.
function setup(...delivers) {
  const saved = { state: { consentedAt: 1 } };
  const delivered = [];
  const sync = createSync({
    load: async () => structuredClone(saved.state),
    save: async (state) => {
      saved.state = structuredClone(state);
    },
    deliver: (entry) => {
      delivered.push(structuredClone(entry));
      return delivers[delivered.length - 1](saved);
    },
  });
  return { sync, saved, delivered };
}

test("보내기 전에 내용을 먼저 저장한다", async () => {
  let during;
  const { sync } = setup(async (saved) => {
    during = structuredClone(saved.state.pending.abc);
    return 7;
  });
  await sync.publish(publish());
  assert.deepEqual(during.post, post());
  assert.equal(during.url, "https://velog.io/@me/글");
});

test("성공하면 저장한 내용을 지우고 감자 글 ID를 기록한다", async () => {
  const { sync, saved } = setup(async () => 7);
  assert.equal(await sync.publish(publish()), "sent");
  assert.deepEqual(saved.state.pending, {});
  assert.deepEqual(saved.state.sent, { abc: 7 });
});

test("실패하면 내용과 이유가 남고 다시 보낼 수 있다", async () => {
  const { sync, saved, delivered } = setup(failWith("FAILED"), async () => 7);
  assert.equal(await sync.publish(publish()), "failed");
  assert.equal(saved.state.pending.abc.code, "FAILED");
  assert.equal(saved.state.pending.abc.message, "이유");

  assert.equal(await sync.retry("abc"), "sent");
  assert.deepEqual(delivered[1].post, post());
  assert.deepEqual(delivered[1].sentTitles, []);
});

test("보내는 도중 브라우저가 꺼지면 모름으로 남고, 다시 보낼 때 이미 등록됐는지 확인한다", async () => {
  const stopped = setup(() => new Promise(() => {}));
  stopped.sync.publish(publish());
  while (!stopped.delivered.length) await new Promise((resolve) => setImmediate(resolve));
  assert.equal(stopped.saved.state.pending.abc.code, "UNKNOWN");

  const restarted = setup(async () => 7);
  restarted.saved.state = stopped.saved.state;
  await restarted.sync.retry("abc");
  assert.deepEqual(restarted.delivered[0].sentTitles, ["제목"]);
});

test("실패한 글을 velog에서 수정하면 고친 내용으로 바로 다시 보낸다", async () => {
  const { sync, delivered } = setup(failWith("FAILED"), async () => 7);
  await sync.publish(publish());
  assert.equal(await sync.publish(publish({ body: "고친 본문" }, false)), "sent");
  assert.equal(delivered[1].post.body, "고친 본문");
});

test("모름 뒤에 제목을 고쳐도 처음 보낸 제목으로 확인한다", async () => {
  const { sync, delivered } = setup(failWith("UNKNOWN"), async () => 7);
  await sync.publish(publish());
  await sync.publish(publish({ title: "고친 제목" }, false));
  assert.equal(delivered[1].post.title, "고친 제목");
  assert.deepEqual(delivered[1].sentTitles, ["제목"]);
});

test("모름 뒤의 재시도가 로그인 때문에 실패해도 등록됐을 수 있다는 사실을 잊지 않는다", async () => {
  const { sync, delivered } = setup(failWith("UNKNOWN"), failWith("LOGIN_REQUIRED"), async () => 7);
  await sync.publish(publish());
  await sync.retry("abc");
  await sync.retry("abc");
  assert.deepEqual(delivered[2].sentTitles, ["제목"]);
});

test("보내는 중에 또 보내면 두 번째는 무시한다", async () => {
  const { sync, delivered } = setup(async () => 7);
  await Promise.all([sync.publish(publish()), sync.retry("abc"), sync.publish(publish({}, false))]);
  assert.equal(delivered.length, 1);
});

test("실패한 글을 비공개로 바꾸면 다시 보내지 않는다", async () => {
  const { sync, delivered } = setup(failWith("FAILED"));
  await sync.publish(publish());
  await sync.publish(publish({ is_private: true }, false));
  await sync.retry("abc");
  assert.equal(delivered.length, 1);
});

test("여러 글을 동시에 처리해도 기록을 잃지 않는다", async () => {
  const { sync, saved } = setup(
    async () => 7,
    async () => 8
  );
  await Promise.all([sync.publish(publish()), sync.publish({ ...publish(), id: "def" })]);
  assert.deepEqual(saved.state.sent, { abc: 7, def: 8 });
});

test("최근 보낸 글을 새로운 순서로 3개까지 기억한다", async () => {
  const { sync, saved } = setup(...[1, 2, 3, 4, 5, 6].map((id) => async () => id));
  for (const id of [1, 2, 3, 4, 5, 6])
    await sync.publish({ ...publish({ title: `글 ${id}` }), id: `v${id}` });
  assert.deepEqual(
    saved.state.recent.map(({ postId, title }) => [postId, title]),
    [6, 5, 4].map((id) => [id, `글 ${id}`])
  );
});

test("동의하기 전에 발행한 글은 저장하지도 보내지도 않는다", async () => {
  const { sync, saved, delivered } = setup(async () => 7);
  saved.state = {};
  assert.equal(await sync.publish(publish()), undefined);
  assert.equal(delivered.length, 0);
  assert.equal(JSON.stringify(saved.state).includes("본문"), false);
});

test("동의하기 전의 임시글은 ID도 기억하지 않는다", async () => {
  const { sync, saved } = setup();
  saved.state = {};
  await sync.publish(publish({ is_temp: true }));
  assert.equal(JSON.stringify(saved.state).includes("abc"), false);
});

test("이전 버전에서 보관한 글도 동의하기 전에는 다시 보내지 않는다", async () => {
  const { sync, saved, delivered } = setup(async () => 7);
  saved.state = { pending: { abc: { ...publish(), sentTitles: [] } } };
  assert.equal(await sync.retry("abc"), undefined);
  assert.equal(delivered.length, 0);

  saved.state.consentedAt = 1;
  assert.equal(await sync.retry("abc"), "sent");
});

test("GitHub로 다시 로그인해야 하면 다른 실패와 구분해서 알린다", async () => {
  const { sync, saved } = setup(failWith("GITHUB_LOGIN_REQUIRED"));
  assert.equal(await sync.publish(publish()), "github-login");
  assert.equal(saved.state.pending.abc.code, "GITHUB_LOGIN_REQUIRED");
});
