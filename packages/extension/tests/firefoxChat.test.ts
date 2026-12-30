// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const contains = vi.fn();
vi.mock("wxt/browser", () => ({
  browser: {
    runtime: { getURL: (p: string) => `moz-extension://x${p}` },
    permissions: { contains: (...a: unknown[]) => contains(...a) },
  },
}));
import { CHAT_AUDIO_PAGE, createFirefoxChatHost } from "../src/chatbot/firefoxHost";

const root = (p: string) => readFileSync(join(process.cwd(), "public", p), "utf8");

describe("Chat IA en Firefox", () => {
  beforeEach(() => {
    document.body.replaceChildren();
    contains.mockReset();
    frames.length = 0;
    vi.restoreAllMocks();
  });

  // happy-dom intenta cargar el marco al insertarlo: aquí solo interesa el elemento.
  const page = () => {
    vi.spyOn(document.body, "append").mockImplementation(
      (...n) => void frames.push(...(n as HTMLIFrameElement[])),
    );
    return createFirefoxChatHost(document, "about:blank");
  };
  const frames: HTMLIFrameElement[] = [];

  it("abre un solo marco de audio aunque se pida varias veces", async () => {
    const host = page();
    const a = host.ensureDocument();
    const b = host.ensureDocument();
    expect(frames).toHaveLength(1);
    frames[0]!.dispatchEvent(new Event("load"));
    await Promise.all([a, b]);
  });

  it("si el marco falla, el siguiente intento crea otro", async () => {
    const host = page();
    const first = host.ensureDocument();
    frames[0]!.dispatchEvent(new Event("error"));
    await expect(first).rejects.toThrow();
    const second = host.ensureDocument();
    expect(frames).toHaveLength(2);
    frames[1]!.dispatchEvent(new Event("load"));
    await second;
  });

  it("sin permiso (o si Firefox falla) no usa la IA", async () => {
    const host = page();
    contains
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(new Error());
    expect(await host.canUseAi!()).toBe(true);
    expect(await host.canUseAi!()).toBe(false);
    expect(await host.canUseAi!()).toBe(false);
  });

  it("la página de audio carga los tres scripts que existen", () => {
    const srcs = [...root(CHAT_AUDIO_PAGE).matchAll(/src="([^"]+)"/g)].map((m) => m[1]!);
    expect(srcs).toEqual(["kstore.js", "lib/hls.light.min.js", "offscreen-audio.js"]);
    for (const s of srcs) expect(root(`chatbot/${s}`).length).toBeGreaterThan(0);
  });

  it.each([16000, 44100, 48000])(
    "el audio a %i Hz llega a 16 kHz sin cambiar la duración",
    (rate) => {
      let Processor: any;
      class Base {
        port = { postMessage: (b: Float32Array) => got.push(b.length) };
      }
      const got: number[] = [];
      new Function(
        "AudioWorkletProcessor",
        "registerProcessor",
        "sampleRate",
        root("chatbot/pcm-worklet.js"),
      )(Base, (_: string, c: unknown) => (Processor = c), rate);
      const p = new Processor({ processorOptions: { rate: 16000 } });
      const block = new Float32Array(128).fill(0.5);
      for (let i = 0; i < (rate * 4) / 128; i++) p.process([[block]]);
      const total = got.reduce((a, b) => a + b, 0);
      expect(Math.abs(total - 64000)).toBeLessThan(4200);
    },
  );
});
