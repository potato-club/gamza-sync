import { shouldSync } from "../shared/should-sync.js";

// velog에 저장된 글을 감자 기술 블로그로 보낼지 정하고, 새로운 "아직 안 보낸 글" 목록을 돌려준다.
// 임시저장한 글의 첫 발행과 발행한 글의 수정은 요청 모양이 같아서, 이 목록에 있는지로 구분한다.
//   unsent: 아직 안 보낸 velog 글 ID 목록, sent: { velog 글 ID: 감자 글 ID }
export function planSync({ id, isNew, post }, { unsent, sent }) {
  if (!shouldSync(post)) return { send: false, unsent: [...new Set([...unsent, id])] };
  return {
    send: !(id in sent) && (isNew || unsent.includes(id)),
    unsent: unsent.filter((unsentId) => unsentId !== id),
  };
}
