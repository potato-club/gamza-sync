const VELOG_IMAGE = /!\[[^\]]*\]\((https:\/\/velog\.velcdn\.com\/[^)\s]+)/g;

// 본문의 velog 이미지를 올리고 주소를 바꾼다. upload(url)은 새 주소를 돌려준다.
export async function moveImages(content, upload) {
  let moved = "";
  let end = 0;
  for (const match of content.matchAll(VELOG_IMAGE)) {
    const url = match[1];
    const matchEnd = match.index + match[0].length;
    moved += content.slice(end, matchEnd - url.length) + (await upload(url));
    end = matchEnd;
  }
  return moved + content.slice(end);
}
