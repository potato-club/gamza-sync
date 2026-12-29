// velog 페이지와 같은 환경(MAIN world)에서 돌며,
// velog가 글을 저장한 요청을 읽어 bridge.js로 넘긴다.
// 확장 API를 쓸 수 없는 환경이다. 여기서 무엇이 실패해도 velog의 발행은 그대로 되어야 한다.
(() => {
  const originalFetch = window.fetch;
  let hasConsent = false;
  document.addEventListener("gamza-sync:start", () => (hasConsent = true));

  async function report(body, response) {
    const { input } = JSON.parse(body).variables;
    const { data } = await response.clone().json();
    const saved = data?.writePost ?? data?.editPost;
    if (!saved?.id) return;
    const { title, body: content, tags, is_temp, is_private } = input;
    const publish = {
      id: saved.id,
      isNew: Boolean(data.writePost),
      url: `https://velog.io/@${saved.user.username}/${saved.url_slug}`,
      post: { title, body: content, tags, is_temp, is_private },
    };
    // 발행 직후 페이지가 바뀌어도 잃지 않도록 바로 전달되는 이벤트를 쓴다.
    document.dispatchEvent(
      new CustomEvent("gamza-sync:publish", { detail: JSON.stringify(publish) })
    );
  }

  window.fetch = async function (input, init) {
    const response = await originalFetch.call(this, input, init);
    const body = init?.body;
    if (
      hasConsent &&
      response.ok &&
      typeof body === "string" &&
      /\b(writePost|editPost)\b/.test(body)
    ) {
      await report(body, response).catch((error) =>
        console.warn("[gamza-sync] 발행한 글을 읽지 못했습니다:", error)
      );
    }
    return response;
  };
})();
