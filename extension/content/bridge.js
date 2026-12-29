// 사용자가 동의한 뒤에만 intercept.js가 글을 읽게 한다. 열려 있던 velog 탭에도 바로 적용된다.
const start = ({ consentedAt }) =>
  consentedAt && document.dispatchEvent(new Event("gamza-sync:start"));
chrome.storage.local.get("consentedAt").then(start);
chrome.storage.onChanged.addListener((changes) =>
  start({ consentedAt: changes.consentedAt?.newValue })
);

// intercept.js가 읽은 글을 백그라운드로 넘긴다.
document.addEventListener("gamza-sync:publish", ({ detail }) => {
  chrome.runtime.sendMessage({ type: "publish", publish: JSON.parse(detail) });
});
