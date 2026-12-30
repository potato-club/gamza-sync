// 글을 다시 보낸다. 서버의 GitHub 토큰이 무효면 로그인 탭을 열고, 로그인이 끝나면 그 글을 보낸다.
// 탭의 주소를 보려면 권한이 더 필요하다. 그래서 그 탭에서 페이지가 열릴 때마다 보내 보고,
// 서버가 받아 주는지로 로그인이 끝났는지 안다. 토큰 때문에 거절된 글은 저장되지 않아 중복되지 않는다.
//   load/save: 로그인을 기다리는 글 { id: velog 글 ID, tabId }, 없으면 undefined
export function createRelogin({ send, openLogin, load, save }) {
  let queue = Promise.resolve();

  async function sendWaiting(tabId) {
    const waiting = await load();
    if (waiting?.tabId !== tabId) return;
    const result = await send(waiting.id);
    if (result !== "github-login") await save(undefined);
    return result;
  }

  return {
    async retry(id) {
      const result = await send(id);
      if (result === "github-login") await save({ id, tabId: await openLogin() });
      return result;
    },
    // 보내는 도중 로그인이 끝날 수 있어, 앞의 시도를 기다렸다가 다시 보낸다.
    pageLoaded(tabId) {
      const result = queue.then(() => sendWaiting(tabId));
      queue = result.catch(() => {});
      return result;
    },
    async tabClosed(tabId) {
      if ((await load())?.tabId === tabId) await save(undefined);
    },
  };
}
