import NextAuth from 'next-auth';
import Discord from 'next-auth/providers/discord';

const staffRoles = (process.env.DISCORD_STAFF_ROLE_IDS ?? '').split(',').map((role) => role.trim()).filter(Boolean);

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
    async jwt({ token, account }) {
      if (account?.access_token) token.discordAccessToken = account.access_token;
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        if (token.sub) (session.user as typeof session.user & { id?: string; isStaff?: boolean }).id = token.sub;
        const accessToken = token.discordAccessToken as string | undefined;
        const guildId = process.env.DISCORD_GUILD_ID;
        if (accessToken && guildId) {
          try {
            const response = await fetch(`https://discord.com/api/v10/users/@me/guilds/${guildId}/member`, { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' });
            if (response.ok) {
              const member = await response.json() as { roles?: string[] };
              (session.user as typeof session.user & { isStaff?: boolean }).isStaff = (member.roles ?? []).some((role) => staffRoles.includes(role));
            }
          } catch { /* Se a verificação falhar, não concede acesso staff. */ }
        }
      }
      return session;
    },
  },
});
