import { hasSource } from "./add-source.js";

const API = "https://api.gamza.xyz";
export const LOGIN_URL = `${API}/oauth2/authorization/github`;
// shortcut: 재시도할 때 최근 글 100개에서만 찾는다.
// 그보다 오래된 글을 다시 보내게 되면 다음 쪽도 찾는다.
const RECENT_POSTS = 100;
// 서버에 보관된 GitHub 토큰이 없거나(G001) 무효다(G002). GitHub로 로그인할 때만 새로 저장된다.
const GITHUB_TOKEN_ERRORS = ["G001", "G002"];

const failure = (code, message) => Object.assign(new Error(message), { code });

// 응답이 없거나 5xx면 unclear, 거절이면 FAILED로 실패한다.
async function call(fetch, path, options, unclear) {
  let response, body;
  try {
    response = await fetch(`${API}${path}`, { credentials: "include", ...options });
    body = await response.json();
  } catch {
    // 거절이 분명하면 본문이 JSON이 아니어도 거절이다(예: nginx의 413).
    if (!(response?.status >= 400 && response.status < 500))
      throw failure(unclear, "감자 기술 블로그의 응답을 받지 못했습니다");
  }
  if (response.status >= 500)
    throw failure(unclear, `감자 기술 블로그 서버 오류 (HTTP ${response.status})`);
  return { ok: response.ok, status: response.status, body };
}

// 토큰을 재발급받아 본다. 서버 장애로 알 수 없으면 FAILED로 실패한다.
export async function isLoggedIn({ fetch = globalThis.fetch } = {}) {
  const { ok, body } = await call(fetch, "/api/auth/reissue", { method: "POST" }, "FAILED");
  // 리프레시 쿠키가 없으면 HTTP는 200이고 본문 status만 401이다.
  return ok && body.status < 400;
}

// 감자 기술 블로그에 글을 등록하고 글 ID를 돌려준다. 실패하면 code로 이유를 알린다.
//   LOGIN_REQUIRED: 로그인해야 한다
//   GITHUB_LOGIN_REQUIRED: 로그인은 되어 있지만 GitHub로 다시 로그인해야 한다. 등록되지 않았다
//   FAILED: 등록되지 않았다
//   UNKNOWN: 등록됐는지 모른다.
//   다시 부를 때 그 제목을 sentTitles로 넘겨야 같은 글이 두 번 등록되지 않는다
// prepareContent는 로그인을 확인한 뒤, 등록하기 직전에 본문을 바꾼다(이미지 옮기기).
export async function sendPost(
  request,
  sourceUrl,
  { sentTitles = [], prepareContent = async (content) => content, fetch = globalThis.fetch } = {}
) {
  async function data(path, options, rejected) {
    const { ok, status, body } = await call(fetch, path, options, "UNKNOWN");
    if (GITHUB_TOKEN_ERRORS.includes(body?.code))
      throw failure(
        "GITHUB_LOGIN_REQUIRED",
        "GitHub 로그인이 만료됐습니다. 다시 보내면 로그인 탭이 열립니다"
      );
    if (!ok)
      throw failure(
        rejected,
        `감자 기술 블로그가 거절했습니다: ${body?.message ?? `HTTP ${status}`}`
      );
    return body.data;
  }

  async function findSent() {
    const { content: posts } = await data(`/api/v1/posts/me?size=${RECENT_POSTS}`, {}, "UNKNOWN");
    for (const { postId } of posts.filter((post) => sentTitles.includes(post.title))) {
      if (hasSource((await data(`/api/v1/posts/${postId}`, {}, "UNKNOWN")).content, sourceUrl))
        return postId;
    }
  }

  if (!(await isLoggedIn({ fetch })))
    throw failure("LOGIN_REQUIRED", "감자 기술 블로그 로그인이 필요합니다");

  const sentId = sentTitles.length ? await findSent() : undefined;
  if (sentId !== undefined) return sentId;

  const content = await prepareContent(request.content).catch((error) => {
    throw failure("FAILED", error.message);
  });
  const created = await data(
    "/api/v1/posts",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...request, content }),
    },
    "FAILED"
  );
  return created.postId;
}
