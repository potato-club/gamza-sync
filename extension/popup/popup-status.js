// 팝업에서 가장 크게 보여 줄 말을 정한다.
//   login: "checking" | "in" | "out" | "unknown", waiting: 아직 등록되지 않은 글 [{ isSending }]
export function popupStatus({ login, waiting, hasRecent }) {
  if (login === "checking")
    return {
      headline: "확인하는 중입니다",
      detail: "감자 기술 블로그의 로그인을 확인하고 있습니다.",
    };
  if (login === "out") {
    return {
      headline: "로그인이 필요합니다",
      detail: waiting.length
        ? "로그인한 뒤 보내지 못한 글을 다시 보내 주세요."
        : "로그인하면 velog에 공개한 새 글이 함께 등록됩니다.",
    };
  }

  const failedCount = waiting.filter(({ isSending }) => !isSending).length;
  if (failedCount)
    return {
      headline: `글 ${failedCount}개를 보내지 못했습니다`,
      detail: "글마다 다시 보낼 수 있습니다.",
    };
  if (waiting.length)
    return { headline: "글을 보내는 중입니다", detail: "끝나면 여기에 결과가 나옵니다." };

  if (login === "unknown")
    return {
      headline: "로그인을 확인하지 못했습니다",
      detail: "인터넷 연결을 확인하고 팝업을 다시 열어 주세요.",
    };
  if (hasRecent)
    return { headline: "모두 등록했습니다", detail: "velog에 새 글을 공개하면 여기에 나타납니다." };
  return { headline: "보낼 준비가 됐습니다", detail: "velog에서 새 글을 공개로 발행해 보세요." };
}
