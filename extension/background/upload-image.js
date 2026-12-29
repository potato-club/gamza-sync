import { fitImage } from "./fit-image.js";
import { toJpeg } from "./to-jpeg.js";

// velog 이미지를 받아 감자 저장소에 올리고 새 주소를 돌려준다.
export async function uploadImage(url, { fetch = globalThis.fetch } = {}) {
  const name = new URL(url).pathname.split("/").at(-1);

  const image = await fetch(url);
  if (!image.ok)
    throw new Error(`velog에서 이미지를 받지 못했습니다: ${name} (HTTP ${image.status})`);
  const blob = await image.blob();

  const form = new FormData();
  form.append("file", await fitImage(new File([blob], name, { type: blob.type }), toJpeg));
  const response = await fetch("https://api.gamza.xyz/api/v1/posts/images", {
    method: "POST",
    credentials: "include",
    body: form,
  });
  if (!response.ok)
    throw new Error(
      `감자 기술 블로그에 이미지를 올리지 못했습니다: ${name} (HTTP ${response.status})`
    );
  return (await response.json()).data;
}
