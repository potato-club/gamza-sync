import { isLoggedIn } from "./send-post.js";
import { shouldSync } from "./should-sync.js";

const element = (tag, properties) => Object.assign(document.createElement(tag), properties);

async function render() {
  const { pending = {}, recent = [] } = await chrome.storage.local.get(["pending", "recent"]);
  const waiting = Object.entries(pending).filter(([, { post }]) => shouldSync(post));
  const sending = await chrome.runtime.sendMessage({ type: "sending", ids: waiting.map(([id]) => id) });

  document.querySelector("#pending-section").hidden = !waiting.length;
  document.querySelector("#empty").hidden = recent.length > 0;
  document.querySelector("#recent").replaceChildren(
    ...recent.map(({ title, postId, sentAt }) => {
      const item = element("li", {});
      item.append(
        element("a", { href: `https://blog.gamza.xyz/posts/${postId}`, target: "_blank", textContent: title }),
        element("small", { textContent: new Date(sentAt).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" }) }),
      );
      return item;
    }),
  );
  document.querySelector("#pending").replaceChildren(
    ...waiting.map(([id, { post, message }]) => {
      const isSending = sending.includes(id);
      const item = element("li", {});
      item.append(
        element("strong", { textContent: post.title }),
        element("p", { textContent: isSending ? "보내는 중입니다" : message }),
        element("button", {
          textContent: "다시 보내기",
          disabled: isSending,
          onclick: async ({ target }) => {
            target.disabled = true;
            await chrome.runtime.sendMessage({ type: "retry", id });
            render();
            showLogin();
          },
        }),
      );
      return item;
    }),
  );
  if (!waiting.length) await chrome.action.setBadgeText({ text: "" });
}

async function showLogin() {
  const loggedIn = await isLoggedIn().catch(() => undefined);
  document.querySelector("#login").hidden = loggedIn !== false;
  const [state, text] = loggedIn === undefined ? ["unknown", "확인 실패"] : loggedIn ? ["in", "로그인됨"] : ["out", "로그아웃됨"];
  const status = document.querySelector("#login-status");
  status.dataset.state = state;
  status.textContent = text;
}

document.querySelector("#login").onclick = () => chrome.tabs.create({ url: "https://api.gamza.xyz/oauth2/authorization/github" });
chrome.storage.onChanged.addListener(render);
render();
showLogin();
