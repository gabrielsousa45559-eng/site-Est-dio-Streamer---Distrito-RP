import 'server-only';

const base = process.env.BOT_API_URL;
const token = process.env.BOT_API_TOKEN;
const guildId = process.env.DISCORD_GUILD_ID;

export type Live = { id: string; title: string; link: string; startedAt: string; streamer: { discordId: string; displayName: string | null; level: string | null } };
export type Rank = { rank: number; streamer: { discordId: string; displayName: string | null; level: string | null }; approvedMinutes: number };
export type Report = { streamers: number; metrics: Array<{ status: string; _count: number; _sum: { durationMinutes: number | null } }>; applications: Array<{ status: string; _count: number }>; requests: Array<{ status: string; _count: number }>; absences: number };

export class BotApiError extends Error { constructor(message: string, public status = 503) { super(message); } }

function apiUrl(path: string, params: Record<string, string>) {
  if (!base || !token || !guildId || guildId.startsWith('[')) throw new BotApiError('Configure BOT_API_URL, BOT_API_TOKEN e DISCORD_GUILD_ID no web/.env.local.');
  const url = new URL(`/api/v1/${path.replace(/^\//, '')}`, base);
  url.searchParams.set('guildId', guildId);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url;
}

async function request<T>(path: string, method: 'GET' | 'PATCH', params: Record<string, string>, body?: unknown): Promise<T> {
  const url = apiUrl(path, params);
  const response = await fetch(url, { method, headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), cache: 'no-store', signal: AbortSignal.timeout(7000) }).catch(() => null);
  if (!response) throw new BotApiError('Não foi possível alcançar a API do bot. Confira se ele está ligado e se a API está habilitada.');
  if (!response.ok) throw new BotApiError(response.status === 401 ? 'A API recusou o token. Confira BOT_API_TOKEN e API_BEARER_TOKEN.' : `A API respondeu com erro ${response.status}.`, response.status);
  return response.json() as Promise<T>;
}

export function botApi<T>(path: string, params: Record<string, string> = {}): Promise<T> { return request<T>(path, 'GET', params); }
export function botApiPatch<T>(path: string, body: unknown): Promise<T> { return request<T>(path, 'PATCH', {}, body); }
