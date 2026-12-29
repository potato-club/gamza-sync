import assert from "node:assert/strict";
import { test } from "node:test";
import { uploadImage } from "../extension/background/upload-image.js";

const URL = "https://velog.velcdn.com/images/me/post/1/image.png";
const png = () => new Response(new Uint8Array(10), { headers: { "content-type": "image/png" } });

function fakeFetch(image, uploaded) {
  const calls = [];
  const fetch = async (url, options) => {
    calls.push({ url, options });
    return url === URL ? image() : uploaded();
  };
  return { fetch, calls };
}

test("velog 이미지를 받아 감자 저장소에 올리고 새 주소를 돌려준다", async () => {
  const { fetch, calls } = fakeFetch(png, () =>
    Response.json({ status: 201, data: "https://gamza/tmp_images/1.png" })
  );
  assert.equal(await uploadImage(URL, { fetch }), "https://gamza/tmp_images/1.png");
  assert.equal(calls[1].url, "https://api.gamza.xyz/api/v1/posts/images");
  assert.equal(calls[1].options.credentials, "include");
  const file = calls[1].options.body.get("file");
  assert.deepEqual([file.name, file.type, file.size], ["image.png", "image/png", 10]);
});

test("velog에서 이미지를 받지 못하면 올리지 않고 실패한다", async () => {
  const { fetch, calls } = fakeFetch(() => new Response("", { status: 404 }));
  await assert.rejects(uploadImage(URL, { fetch }), /image\.png/);
  assert.equal(calls.length, 1);
});

test("감자 서버가 이미지를 거절하면 실패한다", async () => {
  const { fetch } = fakeFetch(png, () =>
    Response.json({ status: 500, message: "서버 오류" }, { status: 500 })
  );
  await assert.rejects(uploadImage(URL, { fetch }), /image\.png/);
});
