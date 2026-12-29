const LABEL = "velog에서 보기";
const sourceLine = (url) => `\n\n[${LABEL}]: ${url}`;

// 원문 주소를 맨 아래에 따로 적는다. 위에 적으면 감자 기술 블로그 목록의 미리보기(본문 앞 100자)를 주소가 차지한다.
export function addSource(content, url) {
  return `> 원문: [${LABEL}]\n\n${content}${sourceLine(url)}`;
}

// 이 velog 글을 옮긴 감자 기술 블로그 글인지 본다.
export function hasSource(content, url) {
  return content.endsWith(sourceLine(url));
}
