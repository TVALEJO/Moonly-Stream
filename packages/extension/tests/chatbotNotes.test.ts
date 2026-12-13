// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), "../public/chatbot/notes.js"),
  "utf8",
);
const evil = '<img src=x onerror="window.pwned=1">';

async function openNotes(data: Record<string, unknown>) {
  document.body.replaceChildren();
  for (const id of ["nav", "main", "msg"]) {
    const el = document.createElement("div");
    el.id = id;
    document.body.append(el);
  }
  const kstore = { get: async (k: string) => ({ [k]: data[k] }) };
  const kmsg = async () => ({ ok: true, answer: `**${evil}**\n- uno` });
  new Function("kstore", "kmsg", source)(kstore, kmsg);
  await new Promise((r) => setTimeout(r, 100));
}

describe("chatbot/notes.js", () => {
  it("renders people, stories and sessions as text, never as markup", async () => {
    await openNotes({
      people: { ana: { name: `Ana ${evil}`, channels: ["ana"], last: 1 } },
      sessIndex: [{ key: "k1", slug: "ana", name: "Ana", start: 1, title: evil }],
      "prof:ana": { text: `## Quién es\n**Ana** ${evil}\n## Datos\n- gusta del café` },
    });
    const main = document.getElementById("main")!;
    expect(document.querySelector("img")).toBeNull();
    expect(document.querySelector("nav, #nav")!.textContent).toContain(`Ana ${evil}`);
    expect(main.querySelector(".story b")!.textContent).toBe("Ana");
    expect(main.querySelector(".md li")!.textContent).toBe("gusta del café");
    expect(main.querySelector(".sess .mut")!.textContent).toBe(evil);

    (main.querySelector(".chips button") as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 100));
    expect(main.querySelector(".answer b")!.textContent).toBe(evil);
    expect(main.querySelector(".answer li")!.textContent).toBe("uno");
    expect(document.querySelector("img")).toBeNull();
  });
});
