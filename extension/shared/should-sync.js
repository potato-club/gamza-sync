// velog 글을 감자 기술 블로그로 보낼지 판단한다.
export function shouldSync(post) {
  return !post.is_temp && !post.is_private;
}
