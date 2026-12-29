import assert from "node:assert/strict";
import { test } from "node:test";
import { toPostRequest } from "../extension/background/to-post-request.js";

const convert = (changes) =>
  toPostRequest({
    title: "제목",
    body: "본문",
    tags: [],
    is_temp: false,
    is_private: false,
    ...changes,
  });

test("감자 기술 블로그 형식의 필드만 남긴다", () => {
  assert.deepEqual(convert({ tags: ["React"] }), {
    title: "제목",
    content: "본문",
    tags: ["React"],
  });
});

test("태그가 없으면 빈 배열을 보낸다", () => {
  assert.deepEqual(convert({ tags: [] }).tags, []);
});

test("태그가 2개면 그대로 보낸다", () => {
  assert.deepEqual(convert({ tags: ["React", "Zod"] }).tags, ["React", "Zod"]);
});

test("태그가 3개면 앞의 2개만 보낸다", () => {
  assert.deepEqual(convert({ tags: ["React", "Zod", "Form"] }).tags, ["React", "Zod"]);
});

test("대소문자만 다른 태그를 합친 뒤에 2개를 고른다", () => {
  assert.deepEqual(convert({ tags: ["react", "React", "typescript"] }).tags, [
    "React",
    "Typescript",
  ]);
});

test("태그는 첫 글자만 대문자로 바꾼다", () => {
  assert.deepEqual(convert({ tags: ["CSR"] }).tags, ["Csr"]);
});

test("제목이 100자면 그대로 보낸다", () => {
  assert.equal(convert({ title: "가".repeat(100) }).title, "가".repeat(100));
});

test("제목이 101자면 앞의 100자만 보낸다", () => {
  assert.equal(convert({ title: "가".repeat(100) + "나" }).title, "가".repeat(100));
});
