import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const revision = "c2e03f26442ab2e4b9e14c3919a85eede2f86d84";
const assets = {
  "web/tinyasr.wasm": "feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7",
  "models/en-ru-uk.tzf.gz": "5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53",
  "models/hi-mr-ur.tzf.gz": "5f537351717b1770462a9d5b5c073e02a8f861b7610afcf517f7b7127cff3840",
  "models/silero_vad.onnx.gz": "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13",
};
const hash = bytes => createHash("sha256").update(bytes).digest("hex");

await Promise.all(Object.entries(assets).map(async ([path, expected]) => {
  const file = new URL("../public/tinyasr/" + path.split("/").pop(), import.meta.url);
  const existing = await readFile(file).catch(() => null);
  if (existing && hash(existing) === expected) return;
  console.log("Fetching TinyASR", path);
  const response = await fetch(`https://raw.githubusercontent.com/dkaraush/tinyasr/${revision}/${path}`);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (hash(bytes) !== expected) throw new Error("Invalid TinyASR asset: " + path);
  await writeFile(file, bytes);
}));
