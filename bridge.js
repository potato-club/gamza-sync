// intercept.js가 읽은 글을 백그라운드로 넘긴다.
document.addEventListener("gamza-sync:publish", ({ detail }) => {
  chrome.runtime.sendMessage({ type: "publish", publish: JSON.parse(detail) });
});
