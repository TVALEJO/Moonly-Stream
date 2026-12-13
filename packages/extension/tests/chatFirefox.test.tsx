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

describe("Chat IA on Firefox", () => {
  it("shows a notice instead of touching the bot, and keeps the Kick channels setting", async () => {
    // Firefox: browser.runtime.getBrowserInfo existe; chrome.storage.session puede faltar.
    vi.stubGlobal("browser", { runtime: { getBrowserInfo: () => Promise.resolve({}) } });
    vi.stubGlobal("chrome", { storage: { local: {} }, runtime: {} });
    expect((await render(<ChatHomeView onOpenSettings={() => undefined} />)).textContent).toContain(
      "solo funciona en Chrome",
    );
    act(() => root?.unmount());
    expect((await render(<ChatMessagesView />)).textContent).toContain("solo funciona en Chrome");
    act(() => root?.unmount());
    const settings = await render(
      <ChatSettingsView kickChannels={{ value: 2, watching: [], onChange: () => undefined }} />,
    );
    expect(settings.textContent).toContain("solo funciona en Chrome");
    expect(settings.textContent).toContain("Varios canales");
  });
});
