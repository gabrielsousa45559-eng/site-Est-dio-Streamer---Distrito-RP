import NextAuth from 'next-auth';
import Discord from 'next-auth/providers/discord';

const staffRoles = (process.env.DISCORD_STAFF_ROLE_IDS ?? '').split(',').map((role) => role.trim()).filter(Boolean);

async function isStaffMember(discordId: string): Promise<boolean | undefined> {
  const base = process.env.BOT_API_URL;
  const apiToken = process.env.BOT_API_TOKEN;
  const guildId = process.env.DISCORD_GUILD_ID;
  if (!base || !apiToken || !guildId || !staffRoles.length) return undefined;
  try {
    const url = new URL(`/api/v1/members/${encodeURIComponent(discordId)}/roles`, base);
    url.searchParams.set('guildId', guildId);
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${apiToken}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return undefined;
    const result = await response.json() as { roleIds?: string[] };
    return (result.roleIds ?? []).some((roleId) => staffRoles.includes(roleId));
  } catch {
    return undefined;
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
        const status = await isStaffMember(token.sub);
        // Se o bot/API estiver temporariamente fora, preserva o último estado conhecido.
        if (status !== undefined) token.isStaff = status;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const user = session.user as typeof session.user & { id?: string; isStaff?: boolean };
        if (token.sub) user.id = token.sub;
        user.isStaff = token.isStaff === true;
      }
      return session;
    },
  },
});
