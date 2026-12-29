import assert from "node:assert/strict";
import { test } from "node:test";
import { moveImages } from "../extension/background/move-images.js";

const velog = (name) => `https://velog.velcdn.com/images/me/post/${name}`;

// 올린 순서대로 다른 주소(https://gamza/1, 2, ...)를 주는 가짜 업로드다. 받은 주소를 urls에 남긴다.
function fakeUpload() {
  const urls = [];
  const upload = async (url) => `https://gamza/${urls.push(url)}`;
  return { upload, urls };
}

test("이미지가 없으면 본문을 그대로 돌려준다", async () => {
  const { upload, urls } = fakeUpload();
  const content = "# 제목\n\n[링크](https://velog.io) 본문";
  assert.equal(await moveImages(content, upload), content);
  assert.deepEqual(urls, []);
});

test("이미지 주소만 바꾸고 나머지는 그대로 둔다", async () => {
  const content = (url) => `# 제목\n\n앞 글 ![구조도](${url}) 뒤 글\n`;
  assert.equal(
    await moveImages(content(velog("a.png")), fakeUpload().upload),
    content("https://gamza/1")
  );
});

test("이미지가 여러 개면 각각 알맞은 새 주소로 바꾼다", async () => {
  const { upload, urls } = fakeUpload();
  const result = await moveImages(`![](${velog("a.png")})\n글\n![](${velog("b.png")})`, upload);
  assert.equal(result, "![](https://gamza/1)\n글\n![](https://gamza/2)");
  assert.deepEqual(urls, [velog("a.png"), velog("b.png")]);
});

// 감자 서버는 같은 임시 이미지 주소가 두 번 있으면 이미지 처리에 실패한다.
test("같은 이미지가 두 번 나오면 따로 올려 서로 다른 주소로 바꾼다", async () => {
  const same = `![](${velog("a.png")})`;
  assert.equal(
    await moveImages(`${same}\n${same}`, fakeUpload().upload),
    "![](https://gamza/1)\n![](https://gamza/2)"
  );
});

test("velog 이미지가 아니면 그대로 둔다", async () => {
  const { upload, urls } = fakeUpload();
  const content = "![](https://img.shields.io/badge/react-blue)";
  assert.equal(await moveImages(content, upload), content);
  assert.deepEqual(urls, []);
});

test("이미지 하나라도 올리지 못하면 전체가 실패한다", async () => {
  const upload = async (url) => {
    if (url === velog("b.png")) throw new Error("업로드 실패");
    return "https://gamza/ok";
  };
  await assert.rejects(
    moveImages(`![](${velog("a.png")})![](${velog("b.png")})![](${velog("c.png")})`, upload),
    /업로드 실패/
  );
});
