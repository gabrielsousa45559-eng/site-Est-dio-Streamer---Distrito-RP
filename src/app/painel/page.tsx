import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { botApi, BotApiError } from '@/lib/bot-api';

type Profile = { displayName: string | null; cityId: string | null; level: string | null; active: boolean; lives: Array<{ title: string; link: string; startedAt: string }>; absences: Array<{ reason: string; expectedReturn: string }> };
export default async function PanelPage() {
  const session = await auth();
  if (!session?.user) redirect('/');
  const discordId = (session.user as typeof session.user & { id?: string }).id;
  let profile: Profile | null = null; let issue = '';
  if (discordId) try { profile = await botApi<Profile>(`streamers/${discordId}`); } catch (error) { issue = error instanceof BotApiError ? error.message : 'Não foi possível consultar seu perfil.'; }
  return <main className="mx-auto min-h-screen max-w-5xl px-5 py-10"><Link href="/" className="text-sm text-yellow-300">← Voltar ao site</Link><div className="mt-8"><p className="text-xs font-bold tracking-[.18em] text-yellow-300">ÁREA DO CRIADOR</p><h1 className="mt-2 text-4xl font-black">Olá, {profile?.displayName ?? session.user.name ?? 'criador'}.</h1><p className="mt-3 text-neutral-400">Seu espaço para acompanhar a atividade registrada pelo bot.</p></div>
    {issue && <div className="glass mt-8 rounded-2xl border-amber-500/20 p-5 text-sm text-amber-100">{issue}<p className="mt-2 text-xs text-neutral-400">Configure a API do bot e conclua o setup do banco para carregar os dados.</p></div>}
    {profile && <div className="mt-8 grid gap-4 sm:grid-cols-2"><Card title="Nível atual" value={profile.level?.replace('_',' ') ?? 'Aguardando aprovação'}/><Card title="ID na cidade" value={profile.cityId ?? 'Não cadastrado'}/><Card title="Situação" value={profile.absences?.length ? 'Ausência registrada' : profile.active ? 'Ativo' : 'Perfil criado'}/><Card title="Live atual" value={profile.lives?.[0]?.title ?? 'Offline'}/></div>}
    {profile?.lives?.[0] && <a href={profile.lives[0].link} target="_blank" className="mt-5 inline-block rounded-xl bg-yellow-400 px-5 py-3 font-bold text-black">Abrir minha live</a>}
    <div className="glass mt-8 rounded-2xl p-6"><h2 className="text-xl font-bold">Próximas ferramentas</h2><p className="mt-2 text-sm leading-6 text-neutral-400">Relatórios pessoais, histórico de métricas aprovadas, vouchers e registro de ausência serão exibidos aqui usando os dados sincronizados do bot.</p></div>
  </main>;
}
function Card({title,value}:{title:string;value:string}) { return <div className="glass rounded-2xl p-5"><p className="text-xs font-bold tracking-widest text-neutral-500">{title.toUpperCase()}</p><p className="mt-3 text-xl font-bold text-yellow-200">{value}</p></div> }
