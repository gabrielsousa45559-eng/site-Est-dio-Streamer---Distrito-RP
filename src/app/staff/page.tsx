import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { botApi, BotApiError, type Report } from '@/lib/bot-api';
import { updateStreamer } from './actions';

type StaffStreamer = { id: string; discordId: string; displayName: string | null; cityId: string | null; level: string | null; creatorType?: 'STREAMER' | 'INFLUENCER'; active: boolean; weeklyApprovedMinutes: number; monthlyApprovedMinutes: number; weeklyGoalMinutes: number; monthlyGoalMinutes: number; pendingMetrics: number; earningsTotalCents?: number; earningsCycleCents?: number; voucherEarningsCycleCents?: number; viewsEarningsCycleCents?: number; monthlyVoucherEligibleMinutes?: number; monthlyVoucherRequiredMinutes?: number | null; monthlyVoucherRemainingMinutes?: number | null; monthlyVoucherReached?: boolean };
const levels = [
  ['LEVEL_4', 'Level 4 · Veterano'], ['LEVEL_3', 'Level 3 · Veterano'],
  ['LEVEL_2', 'Level 2 · Iniciante'], ['LEVEL_1', 'Level 1 · Iniciante'],
] as const;
const formatHours = (minutes: number) => `${(minutes / 60).toFixed(1)}h`;

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ tier?: string }> }) {
  const session = await auth();
  if (!session?.user) redirect('/');
  const user = session.user as typeof session.user & { isStaff?: boolean; staffAccessIssue?: string };
  if (!user.isStaff) {
    const details: Record<string, string> = {
      missing_api_config: 'O site não recebeu BOT_API_URL, BOT_API_TOKEN ou DISCORD_GUILD_ID. Confira as variáveis no app do site.',
      invalid_staff_role_ids: 'DISCORD_STAFF_ROLE_IDS está vazio ou não contém IDs numéricos de cargos Discord, separados por vírgula.',
      invalid_guild_id: 'O DISCORD_GUILD_ID do site não está em formato numérico. Coloque apenas o ID do servidor, sem colchetes ou espaços.',
      invalid_discord_user_id: 'O Discord não forneceu um ID de usuário numérico válido nesta sessão. Saia do site e entre novamente com o Discord.',
      invalid_role_lookup_request: 'A solicitação de consulta dos cargos chegou inválida ao bot. Confira DISCORD_GUILD_ID no app do site.',
      bot_api_token_rejected: 'O bot recusou BOT_API_TOKEN. Ele precisa ser igual a API_BEARER_TOKEN nas variáveis do app do bot.',
      bot_role_route_missing: 'O bot ainda está com uma versão anterior. Atualize/reinicie o app do bot para carregar a consulta de cargos.',
      bot_api_unreachable: 'O site não conseguiu consultar o bot. Confira se ele está online e se BOT_API_URL aponta para o domínio público do bot.',
      invalid_role_response: 'O bot respondeu sem a lista de cargos. Confira os logs do app do bot.',
      role_checked: 'A consulta funcionou, mas nenhum cargo do seu usuário corresponde aos IDs em DISCORD_STAFF_ROLE_IDS.',
    };
    const reason = details[user.staffAccessIssue ?? ''] ?? (user.staffAccessIssue?.startsWith('role_lookup_http_') ? `A consulta de cargos retornou HTTP ${user.staffAccessIssue.slice('role_lookup_http_'.length)}. Veja os logs do app do bot.` : 'Entre com a conta Discord que tem o cargo de equipe e confirme que está no servidor configurado.');
    return <main className="mx-auto min-h-screen max-w-3xl px-5 py-12"><Link href="/" className="text-sm text-yellow-300">← Voltar ao site</Link><section className="glass mt-7 rounded-3xl p-7"><p className="text-xs font-bold tracking-[.18em] text-yellow-300">ÁREA RESTRITA</p><h1 className="mt-2 text-3xl font-black">Acesso da equipe não identificado</h1><p className="mt-4 text-sm leading-6 text-neutral-300">{reason}</p></section></main>;
  }
  const { tier = 'ALL' } = await searchParams;

  let weekly: Report | null = null; let monthly: Report | null = null; let streamers: StaffStreamer[] = []; let issue = '';
  const now = new Date();
  const monday = new Date(now); monday.setUTCHours(0, 0, 0, 0); monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const rosterFilter: Record<string, string> = tier === 'INFLUENCER' ? { creatorType: tier } : tier === 'ALL' ? {} : { level: tier };
  const [reports, roster] = await Promise.allSettled([
    Promise.all([botApi<Report>('reports', { from: monday.toISOString() }), botApi<Report>('reports', { from: monthStart.toISOString() })]),
    botApi<StaffStreamer[]>('staff/streamers', rosterFilter),
  ]);
  if (reports.status === 'fulfilled') [weekly, monthly] = reports.value;
  else issue = reports.reason instanceof BotApiError ? reports.reason.message : 'Não foi possível carregar os relatórios.';
  if (roster.status === 'fulfilled') streamers = roster.value;
  else issue ||= roster.reason instanceof BotApiError ? roster.reason.message : 'Não foi possível carregar a lista de streamers.';

  const weeklyApproved = weekly?.metrics.find((item) => item.status === 'APPROVED');
  const monthlyApproved = monthly?.metrics.find((item) => item.status === 'APPROVED');
  const weeklyPending = weekly?.metrics.find((item) => item.status === 'PENDING');
  return <main className="mx-auto min-h-screen max-w-7xl px-5 py-8 md:px-8 md:py-12">
    <Link href="/" className="text-sm text-yellow-300">← Site público</Link>
    <header className="mt-7"><p className="text-xs font-bold tracking-[.18em] text-yellow-300">OPERAÇÃO · EQUIPE</p><h1 className="mt-2 text-4xl font-black">Gestão de criadores</h1><p className="mt-3 max-w-3xl text-neutral-400">Acompanhe metas, voucher e ganhos aprovados por streamer e por Influencer. Níveis 1–2 são iniciantes; níveis 3–4 são criadores veteranos.</p></header>
    {issue && <div className="glass mt-6 rounded-2xl border-amber-500/20 p-5 text-sm text-amber-100">{issue}</div>}
    {weekly && monthly && <section className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Stat title="Streamers cadastrados" value={String(streamers.length)}/><Stat title="Horas aprovadas · semana" value={formatHours(weeklyApproved?._sum.durationMinutes ?? 0)}/><Stat title="Horas aprovadas · mês" value={formatHours(monthlyApproved?._sum.durationMinutes ?? 0)}/><Stat title="Métricas pendentes · semana" value={String(weeklyPending?._count ?? 0)}/></section>}

    <section className="mt-10"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold tracking-[.16em] text-yellow-300">EQUIPE</p><h2 className="mt-2 text-2xl font-black">Progresso individual</h2></div><span className="text-xs text-neutral-500">{streamers.length} perfil(is)</span></div>
      <nav className="mt-5 flex flex-wrap gap-2">{[['ALL','Todos'],['LEVEL_1','Level 1'],['LEVEL_2','Level 2'],['LEVEL_3','Level 3'],['LEVEL_4','Level 4'],['INFLUENCER','Influencer'],['UNASSIGNED','Sem nível']].map(([value,label])=><Link key={value} href={value === 'ALL' ? '/staff' : `/staff?tier=${value}`} className={`rounded-full border px-4 py-2 text-xs font-semibold ${tier === value ? 'border-yellow-400 bg-yellow-400 text-black' : 'border-white/10 bg-white/[.025] text-neutral-300 hover:border-yellow-400/30'}`}>{label}</Link>)}</nav>
      {!streamers.length && !issue && <div className="glass mt-5 rounded-2xl p-7 text-center text-sm text-neutral-400">Nenhum streamer encontrado nesse filtro.</div>}
      <div className="mt-5 grid gap-4 lg:grid-cols-2">{streamers.map((streamer) => <StreamerCard key={streamer.id} streamer={streamer}/>)}</div>
    </section>

    {monthly && <section className="mt-10 grid gap-4 md:grid-cols-2"><Summary title="Inscrições · mês" rows={monthly.applications.map((row) => [row.status, row._count])}/><Summary title="Solicitações · mês" rows={monthly.requests.map((row) => [row.status, row._count])}/></section>}
    <p className="mt-7 text-xs text-neutral-600">Os dados vêm dos registros do Supabase usados pelo bot. Apenas métricas aprovadas contam para as metas e para o extrato de ganhos.</p>
  </main>;
}

function StreamerCard({ streamer }: { streamer: StaffStreamer }) {
  const weekPct = streamer.weeklyGoalMinutes ? Math.min(100, Math.round(streamer.weeklyApprovedMinutes / streamer.weeklyGoalMinutes * 100)) : 0;
  const monthPct = streamer.monthlyGoalMinutes ? Math.min(100, Math.round(streamer.monthlyApprovedMinutes / streamer.monthlyGoalMinutes * 100)) : 0;
  const weekLeft = Math.max(0, streamer.weeklyGoalMinutes - streamer.weeklyApprovedMinutes);
  const monthLeft = Math.max(0, streamer.monthlyGoalMinutes - streamer.monthlyApprovedMinutes);
  return <article className="glass rounded-2xl p-5 md:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-bold">{streamer.displayName ?? `Streamer ${streamer.discordId}`}</h3><p className="mt-1 text-xs text-neutral-500">ID cidade: {streamer.cityId ?? '—'} · Discord: <a className="text-neutral-400 hover:text-yellow-300" href={`https://discord.com/users/${streamer.discordId}`} target="_blank" rel="noreferrer">{streamer.discordId}</a></p></div><span className={`rounded-full px-3 py-1 text-[10px] font-bold ${streamer.active ? 'bg-emerald-500/10 text-emerald-300' : 'bg-white/5 text-neutral-500'}`}>{streamer.active ? 'ATIVO' : 'INATIVO'}</span></div>
    <p className="mt-4 text-xs font-semibold text-yellow-200">{streamer.creatorType === 'INFLUENCER' ? 'Influencer' : streamer.level ? `${streamer.level.replace('_',' ')} · ${Number(streamer.level.at(-1)) >= 3 ? 'Criador veterano' : 'Streamer iniciante'}` : 'Sem nível definido'}{streamer.pendingMetrics ? ` · ${streamer.pendingMetrics} métrica(s) pendente(s)` : ''}</p>
    <div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-xl border border-yellow-400/10 bg-yellow-400/[.035] p-3"><p className="text-[10px] font-bold tracking-widest text-neutral-500">VOUCHER · CICLO</p><p className="mt-1 font-bold text-yellow-200">{new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format((streamer.voucherEarningsCycleCents ?? 0)/100)}</p></div><div className="rounded-xl border border-white/5 bg-black/20 p-3"><p className="text-[10px] font-bold tracking-widest text-neutral-500">VIEWS · CICLO</p><p className="mt-1 font-bold">{new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format((streamer.viewsEarningsCycleCents ?? 0)/100)}</p></div><div className="col-span-2 rounded-xl border border-white/5 bg-black/20 p-3"><p className="text-[10px] font-bold tracking-widest text-neutral-500">GANHOS ACUMULADOS</p><p className="mt-1 font-bold">{new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format((streamer.earningsTotalCents ?? 0)/100)}</p></div></div>
    <div className="mt-5 space-y-4"><Progress title="Meta semanal" current={streamer.weeklyApprovedMinutes} goal={streamer.weeklyGoalMinutes} percent={weekPct} left={weekLeft}/><Progress title="Meta mensal" current={streamer.monthlyApprovedMinutes} goal={streamer.monthlyGoalMinutes} percent={monthPct} left={monthLeft}/></div>
    <VoucherProgress eligible={streamer.monthlyVoucherEligibleMinutes ?? 0} required={streamer.monthlyVoucherRequiredMinutes ?? null} remaining={streamer.monthlyVoucherRemainingMinutes ?? null} reached={streamer.monthlyVoucherReached ?? false}/>
    <form action={updateStreamer} className="mt-5 flex flex-wrap items-end gap-3 border-t border-white/5 pt-4"><input type="hidden" name="id" value={streamer.id}/><label className="min-w-44 flex-1 text-[10px] font-bold tracking-widest text-neutral-500">NÍVEL<select name="level" defaultValue={streamer.level ?? ''} className="mt-2 w-full rounded-lg border border-white/10 bg-neutral-950 px-3 py-2 text-sm text-neutral-100"><option value="">Sem nível</option>{levels.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label className="flex items-center gap-2 pb-2 text-xs text-neutral-300"><input type="checkbox" name="active" defaultChecked={streamer.active} className="accent-yellow-400"/> Ativo</label><button className="rounded-lg bg-yellow-400 px-4 py-2 text-xs font-bold text-black hover:bg-yellow-300">Salvar alterações</button></form>
  </article>;
}
function Progress({title,current,goal,percent,left}:{title:string;current:number;goal:number;percent:number;left:number}) { return <div><div className="flex justify-between gap-2 text-xs"><span className="text-neutral-400">{title}</span><b>{formatHours(current)} <span className="font-normal text-neutral-600">/ {formatHours(goal)}</span></b></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-white/5"><div className="h-full rounded-full bg-gradient-to-r from-yellow-700 to-yellow-300" style={{width:`${percent}%`}}/></div><p className="mt-1 text-right text-[10px] text-neutral-600">{left ? `Faltam ${formatHours(left)}` : 'Meta atingida'}</p></div> }
function VoucherProgress({eligible,required,remaining,reached}:{eligible:number;required:number|null;remaining:number|null;reached:boolean}) { if (required === null) return <div className="mt-5 rounded-xl border border-white/5 bg-black/20 p-4 text-xs text-neutral-500">Defina um nível para calcular a meta de voucher.</div>; const percent = Math.min(100, Math.round(eligible / required * 100)); return <div className="mt-5 rounded-xl border border-yellow-400/10 bg-yellow-400/[.035] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-bold tracking-[.15em] text-yellow-300">VOUCHER DO MÊS</p><p className="mt-1 text-sm font-semibold">{formatHours(eligible)} <span className="font-normal text-neutral-500">de {formatHours(required)} elegíveis</span></p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${reached ? 'bg-emerald-500/10 text-emerald-300' : 'bg-yellow-400/10 text-yellow-200'}`}>{reached ? 'META ATINGIDA' : `${percent}%`}</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-white/5"><div className={`h-full rounded-full ${reached ? 'bg-emerald-400' : 'bg-gradient-to-r from-yellow-700 to-yellow-300'}`} style={{width:`${percent}%`}}/></div><p className="mt-2 text-right text-[11px] text-neutral-400">{reached ? 'Pronto para solicitar voucher' : `Faltam ${formatHours(remaining ?? 0)}`}</p><p className="mt-2 text-[10px] leading-4 text-neutral-600">Só contam dias com pelo menos 2h aprovadas; o crédito é limitado a 2h por dia. As horas completas continuam na meta mensal e no ranking.</p></div> }
function Stat({title,value}:{title:string;value:string}) { return <div className="glass rounded-2xl p-5"><p className="text-[10px] font-bold tracking-[.14em] text-neutral-500">{title.toUpperCase()}</p><p className="mt-3 text-2xl font-black text-yellow-200">{value}</p></div> }
function Summary({title,rows}:{title:string;rows:Array<[string,number]>}) { return <div className="glass rounded-2xl p-6"><h2 className="font-bold">{title}</h2>{rows.length ? rows.map(([key,count])=><p key={key} className="mt-3 flex justify-between border-b border-white/5 pb-2 text-sm"><span className="text-neutral-400">{key}</span><b>{count}</b></p>) : <p className="mt-3 text-sm text-neutral-500">Sem registros no período.</p>}</div> }
