import { planSync } from "./plan-sync.js";
import { shouldSync } from "../shared/should-sync.js";
import { toPostRequest } from "./to-post-request.js";

const RECENT_COUNT = 3; // 더 늘리면 팝업이 Chrome의 최대 높이(600px)를 넘을 수 있다

// 발행한 글을 감자 기술 블로그로 보내고 결과를 기억한다.
//   consentedAt: 사용자가 동의한 시각. 없으면 아무 글도 저장하거나 보내지 않는다
//   unsent: 아직 안 보낸 velog 글 ID 목록, sent: { velog 글 ID: 감자 글 ID }
//   pending: { velog 글 ID: 보내는 중이거나 실패한 글 }.
//   sentTitles는 감자에 등록됐을 수도 있는 제목들이다.
// deliver(글)은 감자 글 ID를 돌려주거나 code가 있는 오류로 실패한다(send-post.js).
export function createSync({ load, save, deliver }) {
  const sending = new Set();

  // 읽고 고쳐 쓰는 동안 다른 변경이 끼어들면 기록을 잃으므로 한 줄로 세운다.
  let queue = Promise.resolve();
  function update(change) {
    const result = queue.then(async () => {
      const state = { unsent: [], sent: {}, pending: {}, ...(await load()) };
      const value = change(state);
      await save(state);
      return value;
    });
    queue = result.catch(() => {});
    return result;
  }

  async function send(id) {
    if (sending.has(id)) return;
    sending.add(id);
    try {
      // 도중에 브라우저가 꺼져도 "등록됐는지 모름"으로 남도록 보내기 전에 적어 둔다.
      const entry = await update(({ consentedAt, pending }) => {
        const before = pending[id];
        if (!consentedAt || !before || !shouldSync(before.post)) return;
        const { title } = toPostRequest(before.post);
        pending[id] = {
          ...before,
          sentTitles: [...new Set([...before.sentTitles, title])],
          code: "UNKNOWN",
          message: "보내다가 중단됐습니다",
        };
        return before;
      });
      if (!entry) return;

      try {
        const postId = await deliver(entry);
        await update((state) => {
          delete state.pending[id];
          state.sent[id] = postId;
          state.recent = [
            { title: entry.post.title, postId, sentAt: Date.now() },
            ...(state.recent ?? []),
          ].slice(0, RECENT_COUNT);
        });
        return "sent";
      } catch ({ code = "UNKNOWN", message }) {
        await update(({ pending }) => {
          Object.assign(pending[id], { code, message });
          // 이번에는 등록되지 않은 것이 확실하다.
          if (code !== "UNKNOWN") pending[id].sentTitles = entry.sentTitles;
        });
        return code === "GITHUB_LOGIN_REQUIRED" ? "github-login" : "failed";
      }
    } finally {
      sending.delete(id);
    }
  }

  return {
    // velog에 저장된 글을 받는다. 보냈으면 "sent", 실패했으면 "failed",
    // GitHub로 다시 로그인해야 하면 "github-login", 보낼 글이 아니면 undefined다.
    async publish({ id, isNew, url, post }) {
      await update((state) => {
        if (!state.consentedAt) return;
        const plan = planSync({ id, isNew, post }, state);
        state.unsent = plan.unsent;
        const waiting = state.pending[id];
        if (plan.send || waiting) state.pending[id] = { sentTitles: [], ...waiting, url, post };
      });
      return send(id);
    },
    retry: send,
    isSending: (id) => sending.has(id),
  };
}
