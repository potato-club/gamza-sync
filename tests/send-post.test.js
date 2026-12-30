import assert from "node:assert/strict";
import { test } from "node:test";
import { addSource } from "../extension/shared/add-source.js";
import { isLoggedIn, sendPost } from "../extension/shared/send-post.js";

const URL = "https://velog.io/@me/글";
const request = { title: "제목", content: addSource("본문", URL, "제목"), tags: ["React"] };

const reply = (data, status = 200) =>
  Response.json({ status, message: "서버 메시지", data }, { status });
const networkError = () => {
  throw new TypeError("Failed to fetch");
};

// "메서드 경로"마다 정한 응답을 주는 가짜 서버다. 받은 요청을 calls에 남긴다.
function fakeServer(routes) {
  const calls = [];
  const fetch = async (url, options = {}) => {
    const key = `${options.method ?? "GET"} ${url.replace("https://api.gamza.xyz", "").split("?")[0]}`;
    calls.push({ key, options });
    return { "POST /api/auth/reissue": () => reply({}), ...routes }[key]();
  };
  const posted = () => calls.filter((call) => call.key === "POST /api/v1/posts");
  return { fetch, posted };
}

test("처음 보내는 글을 등록하고 감자 글 ID를 돌려준다", async () => {
  const { fetch, posted } = fakeServer({ "POST /api/v1/posts": () => reply({ postId: 7 }) });
  assert.equal(await sendPost(request, URL, { fetch }), 7);
  assert.equal(posted().length, 1);
  assert.deepEqual(JSON.parse(posted()[0].options.body), request);
  assert.equal(posted()[0].options.credentials, "include");
});

// 리프레시 쿠키가 없으면 HTTP는 200이고 본문 status만 401이다. 만료됐으면 HTTP도 403이다.
for (const [name, reissue] of [
  [
    "로그인한 적이 없으면",
    () => Response.json({ status: 401, message: "리프레시 토큰이 없습니다." }),
  ],
  ["로그인이 만료됐으면", () => reply(undefined, 403)],
]) {
  test(`${name} 로그인이 필요하다고 알리고 글을 보내지 않는다`, async () => {
    const { fetch, posted } = fakeServer({ "POST /api/auth/reissue": reissue });
    await assert.rejects(sendPost(request, URL, { fetch }), { code: "LOGIN_REQUIRED" });
    assert.equal(posted().length, 0);
  });
}

test("재발급 중 서버 장애는 로그인 만료로 보지 않는다", async () => {
  const { fetch, posted } = fakeServer({ "POST /api/auth/reissue": () => reply(undefined, 500) });
  await assert.rejects(sendPost(request, URL, { fetch }), { code: "FAILED" });
  assert.equal(posted().length, 0);
});

test("서버가 거절하면 이유를 담아 실패한다", async () => {
  const { fetch } = fakeServer({ "POST /api/v1/posts": () => reply(undefined, 404) });
  await assert.rejects(sendPost(request, URL, { fetch }), {
    code: "FAILED",
    message: /서버 메시지/,
  });
});

// G001: 서버에 GitHub 토큰이 없음, G002: GitHub가 토큰을 거절함
for (const [code, status] of [
  ["G001", 404],
  ["G002", 401],
]) {
  test(`서버가 ${code}로 거절하면 GitHub로 다시 로그인해야 한다고 알린다`, async () => {
    const { fetch } = fakeServer({
      "POST /api/v1/posts": () => Response.json({ status, code, message: "토큰" }, { status }),
    });
    await assert.rejects(sendPost(request, URL, { fetch }), { code: "GITHUB_LOGIN_REQUIRED" });
  });
}

test("다른 이유의 401은 GitHub 로그인 문제로 보지 않는다", async () => {
  const { fetch } = fakeServer({ "POST /api/v1/posts": () => reply("J001", 401) });
  await assert.rejects(sendPost(request, URL, { fetch }), { code: "FAILED" });
});

// 감자 서버는 글을 저장한 뒤 캐시를 지우다 실패해도 500을 준다.
for (const [name, respond] of [
  ["응답이 없으면", networkError],
  ["서버가 500을 주면", () => reply(undefined, 500)],
]) {
  test(`${name} 등록됐는지 모른다고 알린다`, async () => {
    const { fetch } = fakeServer({ "POST /api/v1/posts": respond });
    await assert.rejects(sendPost(request, URL, { fetch }), { code: "UNKNOWN" });
  });
}

test("재시도할 때 이미 등록된 글이면 다시 등록하지 않고 그 ID를 돌려준다", async () => {
  const { fetch, posted } = fakeServer({
    "GET /api/v1/posts/me": () =>
      reply({
        content: [
          { postId: 3, title: "다른 글" },
          { postId: 7, title: "제목" },
        ],
      }),
    "GET /api/v1/posts/7": () => reply({ postId: 7, content: request.content }),
  });
  assert.equal(await sendPost(request, URL, { sentTitles: ["제목"], fetch }), 7);
  assert.equal(posted().length, 0);
});

test("재시도할 때 제목만 같은 다른 글이 있으면 등록한다", async () => {
  const { fetch, posted } = fakeServer({
    "GET /api/v1/posts/me": () => reply({ content: [{ postId: 3, title: "제목" }] }),
    "GET /api/v1/posts/3": () => reply({ postId: 3, content: "출처 없는 글" }),
    "POST /api/v1/posts": () => reply({ postId: 8 }),
  });
  assert.equal(await sendPost(request, URL, { sentTitles: ["제목"], fetch }), 8);
  assert.equal(posted().length, 1);
});

for (const [name, respond] of [
  ["응답이 없어", networkError],
  ["서버가 거절해", () => reply(undefined, 403)],
]) {
  test(`재시도할 때 ${name} 확인하지 못하면 등록하지 않고 여전히 모른다고 알린다`, async () => {
    const { fetch, posted } = fakeServer({ "GET /api/v1/posts/me": respond });
    await assert.rejects(sendPost(request, URL, { sentTitles: ["제목"], fetch }), {
      code: "UNKNOWN",
    });
    assert.equal(posted().length, 0);
  });
}

test("재시도 전에 제목을 고쳤어도 처음 보낸 제목으로 찾는다", async () => {
  const { fetch, posted } = fakeServer({
    "GET /api/v1/posts/me": () => reply({ content: [{ postId: 7, title: "제목" }] }),
    "GET /api/v1/posts/7": () => reply({ postId: 7, content: request.content }),
  });
  assert.equal(
    await sendPost({ ...request, title: "고친 제목" }, URL, { sentTitles: ["제목"], fetch }),
    7
  );
  assert.equal(posted().length, 0);
});

test("로그인을 확인한 뒤 본문을 준비해서 등록한다", async () => {
  const { fetch, posted } = fakeServer({ "POST /api/v1/posts": () => reply({ postId: 7 }) });
  await sendPost(request, URL, { fetch, prepareContent: async (content) => `${content}!` });
  assert.equal(JSON.parse(posted()[0].options.body).content, `${request.content}!`);
});

test("본문을 준비하지 못하면 등록하지 않고 실패한다", async () => {
  const { fetch, posted } = fakeServer({});
  const prepareContent = async () => {
    throw new Error("이미지 실패");
  };
  await assert.rejects(sendPost(request, URL, { fetch, prepareContent }), {
    code: "FAILED",
    message: "이미지 실패",
  });
  assert.equal(posted().length, 0);
});

test("재발급에 성공하면 로그인한 상태다", async () => {
  assert.equal(await isLoggedIn({ fetch: fakeServer({}).fetch }), true);
});

test("재발급이 거절되면 로그인하지 않은 상태다", async () => {
  const { fetch } = fakeServer({ "POST /api/auth/reissue": () => Response.json({ status: 401 }) });
  assert.equal(await isLoggedIn({ fetch }), false);
});

test("서버 장애면 로그인 여부를 정하지 않고 실패한다", async () => {
  const { fetch } = fakeServer({ "POST /api/auth/reissue": networkError });
  await assert.rejects(isLoggedIn({ fetch }), { code: "FAILED" });
});
