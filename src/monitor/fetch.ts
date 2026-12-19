// 監視対象のページと投稿用画像を取得する。
import sharp from "sharp";
import { fetchBytes, fetchText } from "../shared/http.ts";

/**
 * 一覧ページの HTML を取得する。
 */
export async function fetchListPage(
  url: string,
  options: { userAgent: string; timeoutMs: number },
): Promise<string> {
  return fetchText(url, options);
}

/**
 * 詳細ページの HTML を取得する。
 */
export async function fetchDetailPage(
  url: string,
  options: { userAgent: string; timeoutMs: number },
): Promise<string> {
  return fetchText(url, options);
}

/**
 * 投稿用画像を取得し、上限を超える場合だけ縮小・圧縮する。
 */
export async function fetchImage(
  url: string,
  options: { userAgent: string; timeoutMs: number; maxBytes: number },
): Promise<{ bytes: Buffer; contentType: string }> {
  const image = await fetchBytes(url, options);
  if (image.bytes.byteLength <= options.maxBytes) {
    return image;
  }

  // 再圧縮による劣化を避けるため、毎回元画像から変換する。
  for (const [size, quality] of [
    [2048, 88],
    [1600, 82],
    [1280, 76],
    [960, 70],
    [640, 65],
    [320, 60],
  ] as const) {
    const bytes = await sharp(image.bytes)
      .autoOrient()
      .resize(size, size, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "white" })
      .jpeg({ quality })
      .toBuffer();

    if (bytes.byteLength <= options.maxBytes) {
      return { bytes, contentType: "image/jpeg" };
    }
  }

  throw new Error(`Image still exceeds ${options.maxBytes} bytes after compression: ${url}`);
}
