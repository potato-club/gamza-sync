// 감자 서버는 이미지 하나를 3MB까지만 받는다.
const MAX_BYTES = 3 * 1024 * 1024;
const QUALITIES = [0.9, 0.7];

// 3MB 이상인 이미지를 JPEG로 줄인다. compress(file, quality)는 줄인 Blob을 돌려준다.
export async function fitImage(file, compress) {
  if (file.size < MAX_BYTES) return file;
  // JPEG는 한 장면만 담아서 움직임이 사라진다.
  if (file.type === "image/gif") throw new Error(`3MB 이상인 GIF는 올릴 수 없습니다: ${file.name}`);

  for (const quality of QUALITIES) {
    const blob = await compress(file, quality);
    // 감자 서버는 확장자로 이미지 형식을 정한다.
    if (blob.size < MAX_BYTES)
      return new File([blob], file.name.replace(/\.[^.]*$/, "") + ".jpg", { type: "image/jpeg" });
  }
  throw new Error(`이미지를 3MB 미만으로 줄이지 못했습니다: ${file.name}`);
}
