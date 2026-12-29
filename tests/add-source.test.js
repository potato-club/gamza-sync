import assert from "node:assert/strict";
import { test } from "node:test";
import { addSource, hasSource } from "../extension/shared/add-source.js";

const URL = "https://velog.io/@me/글";

test("본문 위에 출처를, 맨 아래에 주소를 넣고 본문은 그대로 둔다", () => {
  assert.equal(
    addSource("# 제목\n\n본문", URL, "글 제목"),
    `> 원문: [\\[velog\\] 글 제목][velog에서 보기]\n\n# 제목\n\n본문\n\n[velog에서 보기]: ${URL}`
  );
});

test("출처 주소가 같은 글을 알아본다", () => {
  assert.equal(hasSource(addSource("본문", URL, "글 제목"), URL), true);
});

test("주소의 앞부분만 같은 글은 다른 글로 본다", () => {
  assert.equal(hasSource(addSource("본문", `${URL}-2`, "글 제목"), URL), false);
});

test("제목에 마크다운 기호가 있어도 링크가 깨지지 않게 한다", () => {
  const [line] = addSource("본문", URL, "[TIL] a_b_c `*`").split("\n");
  assert.equal(line, "> 원문: [\\[velog\\] \\[TIL\\] a\\_b\\_c \\`\\*\\`][velog에서 보기]");
});

test("형식을 바꾸기 전에 등록한 글도 알아본다", () => {
  assert.equal(
    hasSource(`> 원문: [velog에서 보기]\n\n본문\n\n[velog에서 보기]: ${URL}`, URL),
    true
  );
});
