import { addSource } from "../shared/add-source.js";
import { moveImages } from "./move-images.js";
import { sendPost } from "../shared/send-post.js";
import { shouldSync } from "../shared/should-sync.js";
import { createSync } from "./sync.js";
import { toPostRequest } from "./to-post-request.js";
import { uploadImage } from "./upload-image.js";

const sync = createSync({
  load: () => chrome.storage.local.get(),
  save: (state) => chrome.storage.local.set(state),
  deliver: ({ post, url, sentTitles }) =>
    sendPost({ ...toPostRequest(post), content: addSource(post.body, url, post.title) }, url, {
      sentTitles,
      prepareContent: (content) => moveImages(content, uploadImage),
    }),
});

// 페이지에서 온 값이라 모양을 확인한다.
function isPublish({ id, isNew, url, post } = {}) {
  return (
    [id, url, post?.title, post?.body].every((value) => typeof value === "string") &&
    [isNew, post.is_temp, post.is_private].every((value) => typeof value === "boolean") &&
    Array.isArray(post.tags) &&
    post.tags.every((tag) => typeof tag === "string") &&
    url.startsWith("https://velog.io/@")
  );
}

async function showResult(result) {
  if (result) await chrome.action.setBadgeText({ text: result === "sent" ? "OK" : "!" });
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const fromVelog = sender.origin === "https://velog.io";
  const fromPopup = sender.origin === location.origin;

  if (message.type === "publish" && fromVelog && isPublish(message.publish)) {
    sync.publish(message.publish).then(showResult).finally(respond);
  } else if (message.type === "retry" && fromPopup) {
    sync.retry(message.id).then(showResult).finally(respond);
  } else if (message.type === "sending" && fromPopup) {
    respond(message.ids.filter(sync.isSending));
    return;
  } else return;
  return true; // 끝날 때까지 백그라운드가 꺼지지 않게 한다.
});

// 설치하거나 업데이트한 뒤 아직 동의하지 않았으면 팝업을 열어 보도록 알린다.
chrome.runtime.onInstalled.addListener(async () => {
  const { consentedAt } = await chrome.storage.local.get("consentedAt");
  if (!consentedAt) await chrome.action.setBadgeText({ text: "!" });
});

// 보내는 도중 브라우저가 꺼졌던 글을 알린다.
chrome.runtime.onStartup.addListener(async () => {
  const { pending = {} } = await chrome.storage.local.get("pending");
  if (Object.values(pending).some(({ post }) => shouldSync(post))) await showResult("failed");
});
