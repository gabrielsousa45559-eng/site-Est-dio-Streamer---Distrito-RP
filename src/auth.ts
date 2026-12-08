import NextAuth from 'next-auth';
import Discord from 'next-auth/providers/discord';

const staffRoles = (process.env.DISCORD_STAFF_ROLE_IDS ?? '').split(',').map((role) => role.trim()).filter(Boolean);

type StaffCheck = { allowed: boolean | undefined; issue?: string };

async function checkStaffMember(discordId: string): Promise<StaffCheck> {
  const base = process.env.BOT_API_URL;
  const apiToken = process.env.BOT_API_TOKEN;
  const guildId = process.env.DISCORD_GUILD_ID?.trim();
  if (!base || !apiToken || !guildId) return { allowed: undefined, issue: 'missing_api_config' };
  if (!staffRoles.length || staffRoles.some((role) => !/^\d{17,20}$/.test(role))) return { allowed: undefined, issue: 'invalid_staff_role_ids' };
  try {
    const url = new URL(`/api/v1/members/${encodeURIComponent(discordId)}/roles`, base);
    url.searchParams.set('guildId', guildId);
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${apiToken}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (response.status === 400) {
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (result.error === 'invalid_guild_id') return { allowed: undefined, issue: 'invalid_guild_id' };
      if (result.error === 'invalid_discord_user_id') return { allowed: undefined, issue: 'invalid_discord_user_id' };
      return { allowed: undefined, issue: 'invalid_role_lookup_request' };
    }
    if (response.status === 401) return { allowed: undefined, issue: 'bot_api_token_rejected' };
    if (response.status === 404) return { allowed: undefined, issue: 'bot_role_route_missing' };
    if (!response.ok) return { allowed: undefined, issue: `role_lookup_http_${response.status}` };
    const result = await response.json() as { roleIds?: string[] };
    if (!Array.isArray(result.roleIds)) return { allowed: undefined, issue: 'invalid_role_response' };
    return { allowed: result.roleIds.some((roleId) => staffRoles.includes(roleId)), issue: 'role_checked' };
  } catch {
    return { allowed: undefined, issue: 'bot_api_unreachable' };
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Discord({
      // O Discord envia `iss` no callback; declarar o issuer evita o fallback
      // do Auth.js para https://authjs.dev e permite validar a resposta corretamente.
      issuer: 'https://discord.com',
      authorization: { params: { scope: 'identify guilds.members.read' } },
    }),
  ],
  callbacks: {
    async jwt({ token }) {
      if (token.sub) {
        const check = await checkStaffMember(token.sub.trim());
        // Se o bot/API estiver temporariamente fora, preserva o último estado conhecido.
        if (check.allowed !== undefined) token.isStaff = check.allowed;
        token.staffAccessIssue = check.issue;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const user = session.user as typeof session.user & { id?: string; isStaff?: boolean };
        if (token.sub) user.id = token.sub;
        user.isStaff = token.isStaff === true;
        (user as typeof user & { staffAccessIssue?: string }).staffAccessIssue = token.staffAccessIssue as string | undefined;
      }
      return session;
    },
  },
});
