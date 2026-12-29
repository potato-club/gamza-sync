import assert from "node:assert/strict";
import { test } from "node:test";
import { fitImage } from "../extension/background/fit-image.js";

const LIMIT = 3 * 1024 * 1024;
const image = (size, name = "a.png", type = "image/png") =>
  new File([new Uint8Array(size)], name, { type });

// 부를 때마다 sizes의 다음 크기로 줄여 주는 가짜 압축이다. 받은 인자를 calls에 남긴다.
function fakeCompress(...sizes) {
  const calls = [];
  const compress = async (file, quality) => {
    calls.push({ file, quality });
    return new Blob([new Uint8Array(sizes[calls.length - 1])], { type: "image/jpeg" });
  };
  return { compress, calls };
}

test("3MB보다 1바이트 작으면 원본을 그대로 쓴다", async () => {
  const { compress, calls } = fakeCompress();
  const file = image(LIMIT - 1);
  assert.equal(await fitImage(file, compress), file);
  assert.equal(calls.length, 0);
});

test("정확히 3MB면 줄인다", async () => {
  const { compress } = fakeCompress(100);
  assert.equal((await fitImage(image(LIMIT), compress))?.size, 100);
});

test("첫 번째에 충분히 줄면 품질 90%로 한 번만 줄인다", async () => {
  const { compress, calls } = fakeCompress(LIMIT - 1);
  assert.equal((await fitImage(image(LIMIT + 1), compress))?.size, LIMIT - 1);
  assert.deepEqual(
    calls.map((call) => call.quality),
    [0.9]
  );
});

test("첫 번째 결과도 크면 원본에서 품질 70%로 다시 줄인다", async () => {
  const { compress, calls } = fakeCompress(LIMIT, 200);
  const file = image(LIMIT + 1);
  assert.equal((await fitImage(file, compress))?.size, 200);
  assert.deepEqual(
    calls.map((call) => call.quality),
    [0.9, 0.7]
  );
  assert.equal(calls[1].file, file);
});

test("두 번 줄여도 3MB 이상이면 파일 이름을 알리며 실패한다", async () => {
  const { compress, calls } = fakeCompress(LIMIT, LIMIT);
  await assert.rejects(fitImage(image(LIMIT + 1), compress), /a\.png/);
  assert.equal(calls.length, 2);
});

test("3MB 미만 GIF는 원본을 그대로 쓴다", async () => {
  const file = image(LIMIT - 1, "a.gif", "image/gif");
  assert.equal(await fitImage(file, fakeCompress().compress), file);
});

test("3MB 이상 GIF는 줄이지 않고 실패한다", async () => {
  const { compress, calls } = fakeCompress(100);
  await assert.rejects(fitImage(image(LIMIT, "a.gif", "image/gif"), compress), /a\.gif/);
  assert.equal(calls.length, 0);
});

test("줄인 이미지는 이름과 형식을 JPEG로 바꾼다", async () => {
  const result = await fitImage(image(LIMIT, "my.photo.png"), fakeCompress(100).compress);
  assert.equal(result?.name, "my.photo.jpg");
  assert.equal(result?.type, "image/jpeg");
});
