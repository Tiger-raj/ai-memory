// One worker per question. Terminating it releases the model and all WASM allocations.
type Engine = {
  memory: WebAssembly.Memory;
  tinyasr_alloc(size: number): number;
  tinyasr_dealloc(pointer: number, size: number): void;
  tinyasr_load(model: number, size: number, vad: number, vadSize: number, error: number, capacity: number): number;
  tinyasr_file_new(model: number, language: number, beam: number, error: number, capacity: number): number;
  tinyasr_file_push(file: number, pcm: number, count: number): void;
  tinyasr_file_finish(file: number): void;
  tinyasr_file_next(file: number): number;
};

type Question = { language: "en" | "hi"; samples: Float32Array };
const models = { en: "en-ru-uk.tzf.gz", hi: "hi-mr-ur.tzf.gz" };
const version = "c2e03f26"; // Match the revision in prepare-voice.mjs.

async function asset(name: string, cache?: Cache) {
  const url = new URL(import.meta.env.BASE_URL + "tinyasr/" + name + "?v=" + version, location.origin);
  const hit = await cache?.match(url).catch(() => undefined);
  if (!hit && name.endsWith(".tzf.gz")) postMessage({ status: "Downloading speech model (about 32 MB)…" });
  const response = hit ?? await fetch(url, { signal: AbortSignal.timeout(120000) });
  if (!response.ok) throw new Error(name);
  const bytes = new Uint8Array(await response.arrayBuffer());
  // Some hosts automatically unpack .gz files using Content-Encoding.
  const data = bytes[0] === 31 && bytes[1] === 139
    ? new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())
    : bytes;
  if (data.length < 100000 || data[0] === 60) throw new Error(name);
  if (!hit) await cache?.put(url, new Response(bytes)).catch(() => undefined);
  return data;
}

async function recognize({ language, samples }: Question) {
  // Private browsing and storage quotas can prevent persistent caching.
  let cache: Cache | undefined;
  try {
    cache = await self.caches.open("ai-memory-tinyasr-" + version);
  } catch {
    // The CacheStorage getter itself can throw when storage is blocked.
  }
  const [wasm, model, vad] = await Promise.all([
    asset("tinyasr.wasm", cache), asset(models[language], cache), asset("silero_vad.onnx.gz", cache),
  ]);
  postMessage({ status: "Transcribing on this device…" });
  const { instance } = await WebAssembly.instantiate(wasm, { env: { now: () => performance.now() / 1000 } });
  const api = instance.exports as unknown as Engine;

  function copy(bytes: Uint8Array) {
    const p = api.tinyasr_alloc(bytes.length);
    if (!p) throw new Error("Out of memory");
    new Uint8Array(api.memory.buffer, p, bytes.length).set(bytes);
    return p;
  }
  function decode(p: number) {
    const bytes = new Uint8Array(api.memory.buffer);
    return new TextDecoder().decode(bytes.subarray(p, bytes.indexOf(0, p)));
  }

  const error = api.tinyasr_alloc(512);
  const m = copy(model), v = copy(vad);
  const engine = api.tinyasr_load(m, model.length, v, vad.length, error, 512);
  api.tinyasr_dealloc(m, model.length);
  api.tinyasr_dealloc(v, vad.length);
  if (!engine) throw new Error(decode(error));
  const lang = copy(new TextEncoder().encode(language + "\0"));
  const file = api.tinyasr_file_new(engine, lang, 4, error, 512);
  if (!file) throw new Error(decode(error));

  let text = "";
  function drain() {
    for (let p; (p = api.tinyasr_file_next(file));) {
      const words: { text: string; join?: boolean }[] = JSON.parse(decode(p));
      for (const word of words) text += (word.join ? "" : " ") + word.text;
    }
  }
  // Feed five seconds at a time, as in TinyASR's browser example.
  const pcm = api.tinyasr_alloc(80000 * 4);
  for (let i = 0; i < samples.length; i += 80000) {
    const chunk = samples.subarray(i, i + 80000);
    new Float32Array(api.memory.buffer, pcm, chunk.length).set(chunk);
    api.tinyasr_file_push(file, pcm, chunk.length);
    drain();
  }
  api.tinyasr_file_finish(file);
  drain();
  return text.trim();
}

self.onmessage = async (event: MessageEvent<Question>) => {
  try {
    postMessage({ text: await recognize(event.data) });
  } catch (error) {
    console.error("TinyASR failed", error);
    postMessage({ error: "Transcription failed. Check your connection and try again, or type your question." });
  }
};
