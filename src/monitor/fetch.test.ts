// 投稿用画像のサイズ判定と JPEG 変換を検証する。
import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { fetchImage } from "./fetch.ts";

const options = { userAgent: "test", timeoutMs: 15000 };

test("上限ちょうどの画像は形式も内容も変更しない", async () => {
  const bytes = await sharp({
    create: { width: 10, height: 5, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  const image = await fetchImage(`data:image/png;base64,${bytes.toString("base64")}`, {
    ...options,
    maxBytes: bytes.length,
  });
  assert.deepEqual(image, { bytes, contentType: "image/png" });
});

test("上限超過時は向きと縦横比を保ち、上限内の JPEG に変換する", async (t) => {
  const bytes = await sharp({
    create: {
      width: 2400,
      height: 1200,
      channels: 3,
      background: "white",
      noise: { type: "gaussian", mean: 128, sigma: 60 },
    },
  })
    .withMetadata({ orientation: 6 })
    .jpeg({ quality: 95 })
    .toBuffer();
  assert.ok(bytes.length > 950_000);
  t.mock.method(globalThis, "fetch", () => new Response(new Uint8Array(bytes)));
  const image = await fetchImage("https://example.org/photo.JPG", {
    ...options,
    maxBytes: 950_000,
  });
  assert.ok(image.bytes.length <= 950_000);
  assert.equal(image.contentType, "image/jpeg");
  const metadata = await sharp(image.bytes).metadata();
  assert.equal(metadata.format, "jpeg");
  assert.equal(metadata.height, metadata.width * 2);
  assert.ok(metadata.height < 2048);
});

test("圧縮後も上限を超える場合はエラーを返す", async () => {
  const bytes = await sharp({
    create: { width: 10, height: 5, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  await assert.rejects(
    fetchImage(`data:image/png;base64,${bytes.toString("base64")}`, {
      ...options,
      maxBytes: 1,
    }),
    /after compression/,
  );
});
