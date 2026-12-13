import { describe, expect, it, vi } from "vitest";
import { createAvatarCache, fetchAvatar } from "../src/accounts/avatars";

const json = (body: unknown, ok = true) => ({ ok, json: async () => body }) as unknown as Response;

describe("account avatars", () => {
  it("reads Kick and Twitch profile pictures and drops unsafe URLs", async () => {
    const kick = vi.fn(async () =>
      json({ user: { profile_pic: "https://files.kick.com/a.webp" } }),
    );
    expect(await fetchAvatar("kick", "LAS_VALIJAS", kick)).toBe("https://files.kick.com/a.webp");
    expect(kick).toHaveBeenCalledWith(
      "https://kick.com/api/v2/channels/las-valijas",
      expect.objectContaining({ credentials: "omit" }),
    );
    const twitch = vi.fn(async () =>
      json({ data: { user: { profileImageURL: "https://static-cdn.jtvnw.net/x.png" } } }),
    );
    expect(await fetchAvatar("twitch", "Otra", twitch)).toBe("https://static-cdn.jtvnw.net/x.png");
    expect(
      await fetchAvatar("kick", "x", async () => json({ user: { profile_pic: "javascript:1" } })),
    ).toBeUndefined();
  });

  it("caches a picture for a day", async () => {
    const data: Record<string, unknown> = {};
    const store = {
      get: async (k: string) => ({ [k]: data[k] }),
      set: async (i: Record<string, unknown>) => void Object.assign(data, i),
    };
    const fetchImpl = vi.fn(async () =>
      json({ user: { profile_pic: "https://files.kick.com/a.webp" } }),
    );
    const cache = createAvatarCache(store, fetchImpl);
    expect(await cache.avatar("kick", "a")).toBe("https://files.kick.com/a.webp");
    expect(await cache.avatar("kick", "a")).toBe("https://files.kick.com/a.webp");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
