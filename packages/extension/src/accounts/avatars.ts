import type { Platform } from "@moonly-farm/shared/models";
import { safeHttpsUrl } from "@moonly-farm/shared/rewardEvents";

// Moonly Stream · foto de perfil de una cuenta (para Multicuentas).
//
// Se lee del perfil público, sin la sesión de nadie: Kick desde la API del canal
// y Twitch desde su GraphQL público. Se guarda un día para no preguntar cada vez.

export const AVATARS_KEY = "moonly.avatars";
const AVATAR_TTL_MS = 24 * 60 * 60 * 1000;
// Client-ID público de la web de Twitch (el mismo que usa twitch.tv sin sesión).
const TWITCH_WEB_CLIENT_ID = "kimne78kx3ncx6brgo4mv6wki5h1ko";

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export async function fetchAvatar(
  platform: Platform,
  login: string,
  fetchImpl: FetchLike,
): Promise<string | undefined> {
  if (platform === "kick") {
    const slug = login.toLowerCase().replace(/_/g, "-");
    const r = await fetchImpl(`https://kick.com/api/v2/channels/${encodeURIComponent(slug)}`, {
      credentials: "omit",
      headers: { accept: "application/json" },
    });
    if (!r.ok) return undefined;
    const body = (await r.json()) as { user?: Record<string, unknown> };
    const user = body.user ?? {};
    return safeHttpsUrl(user.profile_pic ?? user.profilepic ?? user.profile_picture);
  }
  const r = await fetchImpl("https://gql.twitch.tv/gql", {
    method: "POST",
    credentials: "omit",
    headers: { "client-id": TWITCH_WEB_CLIENT_ID, "content-type": "application/json" },
    body: JSON.stringify({
      query: "query Avatar($login: String!) { user(login: $login) { profileImageURL(width: 70) } }",
      variables: { login: login.toLowerCase() },
    }),
  });
  if (!r.ok) return undefined;
  const body = (await r.json()) as { data?: { user?: { profileImageURL?: unknown } | null } };
  return safeHttpsUrl(body.data?.user?.profileImageURL);
}

interface AvatarCacheEntry {
  url?: string;
  at: number;
}

export interface AvatarStore {
  get(keys: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

/** Foto en caché (aunque esté vieja) y, si hace falta, la refresca sin bloquear. */
export function createAvatarCache(
  store: AvatarStore,
  fetchImpl: FetchLike,
  now = () => Date.now(),
) {
  const inFlight = new Set<string>();

  async function load(): Promise<Record<string, AvatarCacheEntry>> {
    const raw = (await store.get(AVATARS_KEY))[AVATARS_KEY];
    return raw && typeof raw === "object" ? (raw as Record<string, AvatarCacheEntry>) : {};
  }

  async function refresh(platform: Platform, login: string): Promise<string | undefined> {
    const key = `${platform}:${login.toLowerCase()}`;
    if (inFlight.has(key)) return undefined;
    inFlight.add(key);
    try {
      const url = await fetchAvatar(platform, login, fetchImpl).catch(() => undefined);
      const cache = await load();
      cache[key] = { ...(url ? { url } : {}), at: now() };
      await store.set({ [AVATARS_KEY]: cache });
      return url;
    } finally {
      inFlight.delete(key);
    }
  }

  /** Espera la foto solo la primera vez (máx. 2,5 s); luego responde al momento. */
  async function avatar(
    platform: Platform,
    login: string | undefined,
  ): Promise<string | undefined> {
    if (!login) return undefined;
    const entry = (await load())[`${platform}:${login.toLowerCase()}`];
    if (entry && now() - entry.at < AVATAR_TTL_MS) return entry.url;
    const fresh = refresh(platform, login);
    if (entry) {
      void fresh;
      return entry.url;
    }
    return Promise.race([
      fresh,
      new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 2500)),
    ]);
  }

  return { avatar };
}
