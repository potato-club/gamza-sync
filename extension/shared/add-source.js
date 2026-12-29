// 위의 링크와 아래의 주소를 잇는 이름이라 화면에는 보이지 않는다.
// 바꾸면 이미 등록한 글을 알아보지 못한다.
const LABEL = "velog에서 보기";
const sourceLine = (url) => `\n\n[${LABEL}]: ${url}`;

// 원문 주소를 맨 아래에 따로 적는다.
// 위에 적으면 감자 기술 블로그 목록의 미리보기(본문 앞 100자)를 주소가 차지한다.
export function addSource(content, url, title) {
  const text = `[velog] ${title}`.replace(/[!-/:-@[-`{-~]/g, "\\$&"); // 마크다운 기호가 글자 그대로 보이게
  return `> 원문: [${text}][${LABEL}]\n\n${content}${sourceLine(url)}`;
}

// 이 velog 글을 옮긴 감자 기술 블로그 글인지 본다.
export function hasSource(content, url) {
  return content.endsWith(sourceLine(url));
}
