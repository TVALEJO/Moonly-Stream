import { describe, expect, it } from "vitest";
import { mergeEngineSettings, normalizeChannelName } from "@moonly-farm/shared/settings";

describe("channel names", () => {
  it("turns a Kick name with underscores into Kick's slug", () => {
    expect(normalizeChannelName("LAS_VALIJAS", "kick")).toBe("las-valijas");
    expect(normalizeChannelName("https://kick.com/Las_Valijas?x=1", "kick")).toBe("las-valijas");
    // Twitch keeps underscores: they are part of the login.
    expect(normalizeChannelName("@Some_User", "twitch")).toBe("some_user");
  });

  it("fixes Kick watchlists saved before, without touching Twitch", () => {
    const settings = mergeEngineSettings({
      platform: {
        kick: { watchlistChannels: ["LAS_VALIJAS", "streamer"] },
        twitch: { watchlistChannels: ["some_user"] },
      },
    } as never);
    expect(settings.platform.kick.watchlistChannels).toEqual(["las-valijas", "streamer"]);
    expect(settings.platform.twitch.watchlistChannels).toEqual(["some_user"]);
  });
});
