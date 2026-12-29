import { popupStatus } from "./popup-status.js";
import { isLoggedIn } from "../shared/send-post.js";
import { shouldSync } from "../shared/should-sync.js";

const LOGIN_TEXT = { checking: "확인 중", in: "로그인됨", out: "로그아웃됨", unknown: "확인 실패" };
const $ = (selector) => document.querySelector(selector);
let login = "checking";

function element(tag, properties, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

function retryButton({ id, title, isSending }) {
  return element("button", {
    type: "button",
    className: "main",
    textContent: isSending ? "보내는 중" : "다시 보내기",
    ariaLabel: `${title} ${isSending ? "보내는 중" : "다시 보내기"}`,
    disabled: isSending,
    onclick: async ({ target }) => {
      target.disabled = true;
      await chrome.runtime.sendMessage({ type: "retry", id });
      await checkLogin();
    },
  });
}

async function render() {
  const { consentedAt, pending = {}, recent = [] } = await chrome.storage.local.get(["consentedAt", "pending", "recent"]);
  $("#consent").hidden = Boolean(consentedAt);
  for (const part of ["#login-status", "#app", "footer"]) $(part).hidden = !consentedAt;
  if (!consentedAt) return;

  const entries = Object.entries(pending).filter(([, { post }]) => shouldSync(post));
  const sending = await chrome.runtime.sendMessage({ type: "sending", ids: entries.map(([id]) => id) });
  const waiting = entries.map(([id, { post, message }]) => ({ id, title: post.title, message, isSending: sending.includes(id) }));
  const hadFocus = document.activeElement !== document.body;

  $("#login-status").dataset.state = login;
  $("#login-status").textContent = LOGIN_TEXT[login];
  $("#login").hidden = login !== "out";

  const { headline, detail } = popupStatus({ login, waiting, hasRecent: recent.length > 0 });
  const canRetry = login === "in" || login === "unknown";
  const reason = ({ message, isSending }) =>
    element("p", { className: isSending ? "" : "reason", textContent: isSending ? "감자 기술 블로그로 보내고 있습니다" : message });
  // 글이 하나면 제목과 이유를 큰 글자 바로 아래에 두고, 여러 개면 글마다 한 줄씩 보여 준다.
  const single = canRetry && waiting.length === 1;
  $("#headline").textContent = headline;
  $("#detail").replaceChildren(
    ...(single ? [element("p", { textContent: waiting[0].title }), reason(waiting[0])] : [element("p", { textContent: detail })]),
  );
  $("#waiting").className = single ? "single" : "";
  $("#waiting").replaceChildren(
    ...waiting.map((post) =>
      single
        ? element("li", {}, retryButton(post))
        : element("li", {}, element("div", {}, element("span", { className: "title", textContent: post.title }), reason(post)), ...(canRetry ? [retryButton(post)] : [])),
    ),
  );
  $("#recent").replaceChildren(
    ...recent.map(({ title, postId, sentAt }) =>
      element("li", {},
        element("a", { href: `https://blog.gamza.xyz/posts/${postId}`, target: "_blank" },
          element("span", { className: "title", textContent: title }),
          element("time", { textContent: new Date(sentAt).toLocaleDateString("ko-KR", { month: "long", day: "numeric" }) }),
        ),
      ),
    ),
  );

  // 누른 버튼이 다시 그려져 사라지면 키보드 위치를 잃으므로 다음에 누를 곳으로 옮긴다.
  if (hadFocus && document.activeElement === document.body) $("button:enabled:not([hidden]), a").focus();
  if (!waiting.length) await chrome.action.setBadgeText({ text: "" });
}

async function checkLogin() {
  login = await isLoggedIn().then((loggedIn) => (loggedIn ? "in" : "out"), () => "unknown");
  await render();
}

$("#login").onclick = () => chrome.tabs.create({ url: "https://api.gamza.xyz/oauth2/authorization/github" });
chrome.storage.onChanged.addListener(render);

async function start() {
  await render();
  const { consentedAt } = await chrome.storage.local.get("consentedAt");
  if (consentedAt) await checkLogin(); // 동의하기 전에는 감자 기술 블로그에도 요청하지 않는다.
}
$("#agree").onclick = async () => {
  await chrome.storage.local.set({ consentedAt: Date.now() });
  await start();
};
start();
