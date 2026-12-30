// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatHomeView, ChatMessagesView, ChatSettingsView } from "../../popup-ui/src/chat";
import { PopupRuntimeContext } from "../../popup-ui/src/context";
import type { PopupAdapter } from "../../popup-ui/src/types";

let root: Root | undefined;
afterEach(() => {
  if (root) act(() => root?.unmount());
  root = undefined;
  vi.unstubAllGlobals();
});

async function render(node: React.ReactNode) {
  document.body.innerHTML = "<div id=app></div>";
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  await act(async () => {
    root = createRoot(document.getElementById("app")!);
    root.render(
      <PopupRuntimeContext.Provider value={{ adapter: {} as PopupAdapter, preview: true }}>
        {node}
      </PopupRuntimeContext.Provider>,
    );
  });
  return document.getElementById("app")!;
}

function firefox(granted: boolean) {
  const area = () => ({
    get: vi.fn(async () => ({ "kac.groqKey": "gsk_x", "kac.channels": ["canal"] })),
    set: vi.fn(async () => undefined),
    onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
  });
  const api = {
    storage: { local: area(), session: area() },
    runtime: { getBrowserInfo: vi.fn(), sendMessage: vi.fn(async () => undefined), getURL: String },
    permissions: { contains: vi.fn(async () => granted), request: vi.fn(async () => true) },
  };
  vi.stubGlobal("browser", api);
  // En Firefox chrome.* existe pero no devuelve promesas: no se debe usar.
  vi.stubGlobal("chrome", { storage: { local: { get: () => undefined } }, runtime: {} });
  return api;
}
const consent = { data_collection: ["websiteContent"] };
const allow = (el: HTMLElement) =>
  [...el.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Permitir");

describe("Chat IA on Firefox", () => {
  it("asks once for permission and starts the bot when it is granted", async () => {
    const api = firefox(false);
    const el = await render(<ChatHomeView onOpenSettings={() => undefined} />);
    expect(el.textContent).toContain("canal");
    await act(async () => allow(el)!.click());
    expect(api.permissions.request).toHaveBeenCalledWith(consent);
    expect(api.runtime.sendMessage).toHaveBeenCalledWith({ type: "checkNow", ns: "kac" });
    expect(allow(el)).toBeUndefined();
  });

  it("shows no request when it is already granted", async () => {
    firefox(true);
    const el = await render(<ChatHomeView onOpenSettings={() => undefined} />);
    expect(allow(el)).toBeUndefined();
  });

  it("opens messages and settings like Chrome", async () => {
    firefox(true);
    expect((await render(<ChatMessagesView />)).textContent).not.toContain("solo funciona");
    act(() => root?.unmount());
    const settings = await render(
      <ChatSettingsView kickChannels={{ value: 2, watching: [], onChange: () => undefined }} />,
    );
    expect(settings.textContent).not.toContain("solo funciona");
  });
});
