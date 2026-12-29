import assert from "node:assert/strict";
import { test } from "node:test";
import { addSource, hasSource } from "./add-source.js";

const URL = "https://velog.io/@me/글";

test("본문 위에 출처를, 맨 아래에 주소를 넣고 본문은 그대로 둔다", () => {
  assert.equal(addSource("# 제목\n\n본문", URL), `> 원문: [velog에서 보기]\n\n# 제목\n\n본문\n\n[velog에서 보기]: ${URL}`);
});

test("출처 주소가 같은 글을 알아본다", () => {
  assert.equal(hasSource(addSource("본문", URL), URL), true);
});

test("주소의 앞부분만 같은 글은 다른 글로 본다", () => {
  assert.equal(hasSource(addSource("본문", `${URL}-2`), URL), false);
});
