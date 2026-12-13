import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { keyProviderName } from "../../popup-ui/src/chat";

describe("API keys from any provider", () => {
  it("recognizes each provider by how its key starts", () => {
    expect(keyProviderName("gsk_abc")).toBe("Groq");
    expect(keyProviderName("sk-ant-api03-x")).toBe("Anthropic");
    expect(keyProviderName("sk-or-v1-x")).toBe("OpenRouter");
    expect(keyProviderName("AIzaSyX")).toBe("Gemini");
    expect(keyProviderName("csk-x")).toBe("Cerebras");
    expect(keyProviderName("xai-x")).toBe("xAI");
    expect(keyProviderName(`sk-${"a".repeat(32)}`)).toBe("DeepSeek");
    expect(keyProviderName("sk-proj-x")).toBe("OpenAI");
    expect(keyProviderName("hola")).toBeUndefined();
  });

  it("uses the same rules in the bot as in the popup", () => {
    const bot = readFileSync(new URL("../public/chatbot/offscreen-audio.js", import.meta.url), "utf8");
    for (const prefix of ["^gsk_", "^sk-ant-", "^sk-or-", "^AIza", "^csk-", "^xai-", "^sk-[a-f0-9]{32}$", "^sk-"])
      expect(bot).toContain(`/${prefix}/`);
  });
});
