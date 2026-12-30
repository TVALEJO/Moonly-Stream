import { browser } from "wxt/browser";
import type { ChatBotHost } from "./bot";

// Firefox no tiene documentos offscreen, pero su página de fondo es una página
// normal que no se cierra: el audio del directo vive en un marco dentro de ella.
export const CHAT_AUDIO_PAGE = "chatbot/audio.html";
const LOAD_TIMEOUT_MS = 15_000;

export function createFirefoxChatHost(
  doc: Document = document,
  pageUrl: string = browser.runtime.getURL(`/${CHAT_AUDIO_PAGE}` as never),
): ChatBotHost {
  let loading: Promise<void> | undefined;
  return {
    ensureDocument() {
      loading ??= new Promise<void>((resolve, reject) => {
        const frame = doc.createElement("iframe");
        const fail = (reason: string) => {
          clearTimeout(timer);
          frame.remove();
          loading = undefined; // el siguiente intento crea otro marco
          reject(new Error(reason));
        };
        const timer = setTimeout(() => fail("el audio no cargó"), LOAD_TIMEOUT_MS);
        frame.addEventListener("load", () => {
          clearTimeout(timer);
          resolve();
        });
        frame.addEventListener("error", () => fail("el audio no cargó"));
        frame.src = pageUrl;
        doc.body.append(frame);
      });
      return loading;
    },
    // Firefox pide permiso aparte para mandar contenido de una web a un tercero
    // (la IA que elige el usuario). Se concede desde el popup.
    canUseAi: async () => {
      const contains = browser.permissions.contains as unknown as (p: {
        data_collection: string[];
      }) => Promise<boolean>;
      return contains({ data_collection: ["websiteContent"] }).catch(() => false);
    },
  };
}
