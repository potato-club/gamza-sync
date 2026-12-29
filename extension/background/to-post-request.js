// 감자 기술 블로그 글쓰기 화면의 제한이다. 서버는 검사하지 않는다.
const MAX_TITLE_LENGTH = 100;
const MAX_TAGS = 2;

// 감자 기술 블로그 글쓰기 화면과 같은 표기다(CSR → Csr).
const capitalize = (tag) => tag.charAt(0).toUpperCase() + tag.slice(1).toLowerCase();

// velog 글을 감자 기술 블로그의 글 작성 요청 형식으로 바꾼다.
export function toPostRequest({ title, body, tags }) {
  return {
    title: title.slice(0, MAX_TITLE_LENGTH),
    content: body,
    tags: [...new Set(tags.map(capitalize))].slice(0, MAX_TAGS),
  };
}
