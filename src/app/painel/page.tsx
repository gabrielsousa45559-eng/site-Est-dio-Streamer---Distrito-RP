import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { botApi, BotApiError } from '@/lib/bot-api';

type Metric = { id: string; status: string; durationMinutes: number; submittedAt: string; proofUrl: string; reviewReason: string | null; liveDate?: string | null; startTime?: string | null; endTime?: string | null; averageViewers?: number | null; totalViews?: number | null; platform?: string | null };
type Profile = {
  displayName: string | null; cityId: string | null; level: string | null; creatorType?: 'STREAMER' | 'INFLUENCER'; active: boolean;
  lives: Array<{ id: string; title: string; link: string; startedAt: string; endedAt: string | null; durationMinutes: number | null }>;
  absences: Array<{ reason: string; expectedReturn: string }>;
  metrics: Metric[]; vouchers: Array<{ code: string; amount: number; cycle: string; createdAt: string }>;
  goals: { weeklyMinutes: number; monthlyMinutes: number; prizeMinimumMinutes: number };
  progress: { weeklyApprovedMinutes: number; monthlyApprovedMinutes: number; approvedMinutes: number };
  voucherProgress?: { cycle: string; eligibleMinutes: number; requiredMinutes: number | null; remainingMinutes: number | null; reached: boolean };
  earnings?: { totalCents: number; cycleCents: number; voucherCents: number; viewsCents: number; cycleVoucherCents: number; cycleViewsCents: number; ledger: Array<{ id: string; type: string; date: string; amountCents: number; status: string; description: string; link?: string }> };
  rankings: { weekly: number | null; monthly: number | null };
};

const hours = (minutes: number) => `${Math.floor(minutes / 60)}h ${minutes % 60}min`;
const levelName = (level: string | null) => level?.replace('_', ' ') ?? 'Aguardando aprovação';
const category = (level: string | null, creatorType?: string) => creatorType === 'INFLUENCER' ? 'Influencer' : level === 'LEVEL_3' || level === 'LEVEL_4' ? 'Criador veterano' : 'Streamer iniciante';
const money = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

export default async function PanelPage() {
  const session = await auth();
  if (!session?.user) redirect('/');
  const discordId = (session.user as typeof session.user & { id?: string }).id;
  let profile: Profile | null = null;
  let issue = '';
  if (discordId) {
    try { profile = await botApi<Profile>(`streamers/${encodeURIComponent(discordId)}`); }
    catch (error) { issue = error instanceof BotApiError && error.status === 404 ? '' : error instanceof BotApiError ? error.message : 'Não foi possível consultar seu perfil.'; }
  }
  const avatar = session.user.image;
  const approvedMetrics = profile?.metrics.filter((metric) => metric.status === 'APPROVED') ?? [];
  const liveHistory = profile?.lives ?? [];
  return <main className="mx-auto min-h-screen max-w-6xl px-5 py-8 md:px-8 md:py-12">
    <Link href="/" className="text-sm text-yellow-300">← Voltar ao site</Link>
    <header className="glass mt-7 flex flex-col gap-5 rounded-3xl p-6 md:flex-row md:items-center md:justify-between md:p-8">
      <div className="flex items-center gap-4">
        {avatar ? <Image src={avatar} alt="Foto do Discord" width={72} height={72} unoptimized className="size-16 rounded-2xl border border-yellow-400/30 object-cover md:size-[72px]"/> : <div className="grid size-16 place-items-center rounded-2xl bg-yellow-400 text-2xl font-black text-black">{session.user.name?.slice(0, 1) ?? 'S'}</div>}
        <div><p className="text-xs font-bold tracking-[.18em] text-yellow-300">ÁREA DO CRIADOR</p><h1 className="mt-1 text-3xl font-black">Olá, {profile?.displayName ?? session.user.name ?? 'criador'}.</h1><p className="mt-1 text-sm text-neutral-400">{profile ? `${category(profile.level, profile.creatorType)}${profile.creatorType === 'INFLUENCER' ? '' : ` · ${levelName(profile.level)}`}` : 'Seu painel pessoal do Distrito RP'}</p></div>
      </div>
      {profile && <div className="rounded-2xl border border-white/10 bg-black/20 px-5 py-3"><p className="text-[10px] font-bold tracking-widest text-neutral-500">POSIÇÃO NO RANKING</p><p className="mt-1 font-semibold">Semana <b className="text-yellow-300">{profile.rankings.weekly ? `#${profile.rankings.weekly}` : '—'}</b><span className="mx-3 text-neutral-700">·</span>Mês <b className="text-yellow-300">{profile.rankings.monthly ? `#${profile.rankings.monthly}` : '—'}</b></p></div>}
    </header>

    {issue && <div className="glass mt-6 rounded-2xl border-amber-500/20 p-5 text-sm text-amber-100">{issue}<p className="mt-2 text-xs text-neutral-400">Confira se o bot está online e se `BOT_API_URL` e `BOT_API_TOKEN` estão configurados no site.</p></div>}
    {!profile && !issue && <section className="glass mt-6 rounded-2xl p-6"><h2 className="text-xl font-bold">Seu perfil de streamer ainda não foi cadastrado</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-400">O painel identifica você pelo Discord conectado, mas dar o cargo manualmente no servidor não cria o registro com metas, lives e métricas. Esse perfil é criado quando a equipe aprova seu formulário. Se você já foi aprovado, peça à equipe para conferir se aprovou o formulário usando este mesmo ID do Discord.</p><Link href="/regras" className="mt-5 inline-flex rounded-xl bg-yellow-400 px-5 py-3 text-sm font-bold text-black">Ver níveis e requisitos</Link></section>}

    {profile && <>
      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat title="Horas aprovadas" value={hours(profile.progress.approvedMinutes)} note="Acumulado registrado"/>
        <Stat title="ID na cidade" value={profile.cityId ?? 'Não cadastrado'} note={profile.active ? 'Streamer ativo' : 'Perfil inativo'}/>
        <Stat title="Prêmio mensal" value={hours(profile.goals.prizeMinimumMinutes)} note="Mínimo para concorrer"/>
        <Stat title="Métricas aprovadas" value={String(approvedMetrics.length)} note="Somente aprovadas contam"/>
      </section>

      <section className="mt-8 grid gap-5 lg:grid-cols-2">
        <Goal title="Meta semanal" current={profile.progress.weeklyApprovedMinutes} goal={profile.goals.weeklyMinutes}/>
        <Goal title="Meta mensal" current={profile.progress.monthlyApprovedMinutes} goal={profile.goals.monthlyMinutes}/>
      </section>

      <VoucherGoal progress={profile.voucherProgress} level={profile.level}/>

      <section className="glass mt-6 rounded-2xl p-6"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold tracking-[.16em] text-yellow-300">GANHOS APROVADOS</p><h2 className="mt-2 text-2xl font-black">Meu extrato</h2></div><div className="flex flex-wrap gap-6"><div><p className="text-[10px] font-bold tracking-widest text-neutral-500">VOUCHER · CICLO</p><p className="mt-1 text-lg font-black text-yellow-200">{money(profile.earnings?.cycleVoucherCents ?? 0)}</p></div><div><p className="text-[10px] font-bold tracking-widest text-neutral-500">VIEWS · CICLO</p><p className="mt-1 text-lg font-black text-yellow-200">{money(profile.earnings?.cycleViewsCents ?? 0)}</p></div><div><p className="text-[10px] font-bold tracking-widest text-neutral-500">ACUMULADO</p><p className="mt-1 text-lg font-black text-yellow-200">{money(profile.earnings?.totalCents ?? 0)}</p></div></div></div>
        {profile.earnings?.ledger.length ? <div className="mt-5 space-y-2">{profile.earnings.ledger.map((entry) => <article key={entry.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[.025] p-4"><div><p className="font-semibold">{entry.type === 'LIVE' ? 'Live' : entry.type === 'INFLUENCER' ? 'Post Influencer' : 'Views'} <span className="ml-2 text-xs font-normal text-neutral-500">{new Date(`${entry.date}T12:00:00`).toLocaleDateString('pt-BR')}</span></p><p className="mt-1 text-xs text-neutral-500">{entry.description}</p></div><div className="flex items-center gap-3"><b className="text-yellow-200">{money(entry.amountCents)}</b>{entry.link && <a href={entry.link} target="_blank" rel="noreferrer" className="text-xs text-yellow-300">Abrir ↗</a>}</div></article>)}</div> : <Empty>Ainda não há ganhos aprovados.</Empty>}
      </section>

      <section className="mt-10 grid gap-6 xl:grid-cols-[1.2fr_.8fr]">
        <div className="glass rounded-2xl p-6"><div className="flex items-end justify-between"><div><p className="text-xs font-bold tracking-[.16em] text-yellow-300">ATIVIDADE</p><h2 className="mt-2 text-2xl font-black">Minhas lives</h2></div><span className="text-xs text-neutral-500">{liveHistory.length} recentes</span></div>
          {liveHistory.length ? <div className="mt-5 space-y-3">{liveHistory.map((live) => <article key={live.id} className="rounded-xl border border-white/5 bg-white/[.025] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><b>{live.title}</b><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${live.endedAt ? 'bg-white/5 text-neutral-400' : 'bg-rose-500/10 text-rose-300'}`}>{live.endedAt ? 'ENCERRADA' : 'AO VIVO'}</span></div><p className="mt-2 text-xs text-neutral-500">Início: {new Date(live.startedAt).toLocaleString('pt-BR')}{live.durationMinutes ? ` · Duração ${hours(live.durationMinutes)}` : ''}</p><a href={live.link} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs font-semibold text-yellow-300">Abrir transmissão ↗</a></article>)}</div> : <Empty>Nenhuma live registrada ainda.</Empty>}
        </div>
        <div className="glass rounded-2xl p-6"><p className="text-xs font-bold tracking-[.16em] text-yellow-300">RECONHECIMENTO</p><h2 className="mt-2 text-2xl font-black">Meus vouchers</h2>{profile.vouchers.length ? <div className="mt-5 space-y-3">{profile.vouchers.map((voucher) => <div key={voucher.code} className="flex items-center justify-between gap-3 rounded-xl border border-yellow-400/10 bg-yellow-400/[.035] p-4"><div><p className="font-mono font-bold text-yellow-200">{voucher.code}</p><p className="mt-1 text-xs text-neutral-500">Ciclo {voucher.cycle}</p></div><b>R$ {Number(voucher.amount).toFixed(2)}</b></div>)}</div> : <Empty>Nenhum voucher registrado ainda.</Empty>}</div>
      </section>

      <section className="glass mt-6 rounded-2xl p-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold tracking-[.16em] text-yellow-300">CONFERÊNCIA</p><h2 className="mt-2 text-2xl font-black">Minhas métricas</h2></div><span className="text-xs text-neutral-500">{profile.metrics.length} registros recentes</span></div>
        {profile.metrics.length ? <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm"><thead className="text-[10px] tracking-widest text-neutral-500"><tr><th className="pb-3">DATA DA LIVE</th><th className="pb-3">INÍCIO</th><th className="pb-3">FINALIZAÇÃO</th><th className="pb-3">HORAS</th><th className="pb-3">MÉDIA</th><th className="pb-3">VISUALIZAÇÕES</th><th className="pb-3">STATUS</th><th className="pb-3">COMPROVANTE</th></tr></thead><tbody>{profile.metrics.map((metric) => <tr key={metric.id} className="border-t border-white/5"><td className="py-3 text-neutral-400">{metric.liveDate ? new Date(`${metric.liveDate}T12:00:00`).toLocaleDateString('pt-BR') : new Date(metric.submittedAt).toLocaleDateString('pt-BR')}</td><td className="py-3 text-neutral-400">{metric.startTime?.slice(0,5) ?? '—'}</td><td className="py-3 text-neutral-400">{metric.endTime?.slice(0,5) ?? '—'}</td><td className="py-3 font-semibold">{hours(metric.durationMinutes)}</td><td className="py-3 text-neutral-400">{metric.averageViewers ?? '—'}</td><td className="py-3 text-neutral-400">{metric.totalViews === null || metric.totalViews === undefined ? '—' : Number(metric.totalViews).toLocaleString('pt-BR')}</td><td className="py-3"><span className={`rounded-full px-2.5 py-1 text-xs ${metric.status === 'APPROVED' ? 'bg-emerald-500/10 text-emerald-300' : metric.status === 'REJECTED' ? 'bg-rose-500/10 text-rose-300' : 'bg-amber-500/10 text-amber-200'}`}>{metric.status === 'APPROVED' ? 'Aprovada' : metric.status === 'REJECTED' ? 'Recusada' : 'Pendente'}</span>{metric.reviewReason && <p className="mt-1 max-w-xs text-xs text-rose-300">{metric.reviewReason}</p>}</td><td className="py-3">{metric.proofUrl && <a href={metric.proofUrl} target="_blank" rel="noreferrer" className="text-yellow-300">Ver comprovante ↗</a>}</td></tr>)}</tbody></table></div> : <Empty>Nenhuma métrica enviada ainda.</Empty>}
      </section>
      {profile.absences[0] && <div className="mt-6 rounded-2xl border border-indigo-400/15 bg-indigo-400/5 p-5 text-sm"><b>Ausência ativa</b><p className="mt-1 text-neutral-400">{profile.absences[0].reason} · retorno previsto em {new Date(profile.absences[0].expectedReturn).toLocaleDateString('pt-BR')}</p></div>}
    </>}
  </main>;
}

function Stat({title,value,note}:{title:string;value:string;note:string}) { return <article className="glass rounded-2xl p-5"><p className="text-[10px] font-bold tracking-[.15em] text-neutral-500">{title.toUpperCase()}</p><p className="mt-3 text-2xl font-black text-yellow-200">{value}</p><p className="mt-2 text-xs text-neutral-500">{note}</p></article> }
function Goal({title,current,goal}:{title:string;current:number;goal:number}) { const percent = goal ? Math.min(100, Math.round(current / goal * 100)) : 0; const left = Math.max(0, goal - current); return <article className="glass rounded-2xl p-6"><div className="flex justify-between gap-4"><div><p className="text-xs font-bold tracking-widest text-yellow-300">PROGRESSO</p><h2 className="mt-2 text-xl font-bold">{title}</h2></div><b className="text-2xl text-yellow-200">{percent}%</b></div><div className="mt-5 h-3 overflow-hidden rounded-full bg-white/5"><div className="h-full rounded-full bg-gradient-to-r from-yellow-600 to-yellow-300 transition-all" style={{width:`${percent}%`}}/></div><div className="mt-3 flex justify-between text-sm"><span>{hours(current)} <span className="text-neutral-600">de {hours(goal)}</span></span><span className="text-neutral-400">{left ? `Faltam ${hours(left)}` : 'Meta atingida 🎉'}</span></div></article> }
function VoucherGoal({progress,level}:{progress:Profile['voucherProgress'];level:string|null}) { const required = progress?.requiredMinutes ?? (level === 'LEVEL_1' || level === 'LEVEL_2' ? 2100 : level === 'LEVEL_3' || level === 'LEVEL_4' ? 2880 : null); if (required === null) return <section className="glass mt-6 rounded-2xl border border-white/5 p-6"><p className="text-xs font-bold tracking-[.16em] text-yellow-300">VOUCHER DO MÊS</p><h2 className="mt-2 text-xl font-bold">Aguardando definição de nível</h2><p className="mt-2 text-sm text-neutral-400">Assim que a equipe definir seu tier, seu objetivo mensal de voucher aparecerá aqui.</p></section>; const eligible = progress?.eligibleMinutes ?? 0; const remaining = progress?.remainingMinutes ?? Math.max(0, required - eligible); const reached = progress?.reached ?? eligible >= required; const percent = Math.min(100, Math.round(eligible / required * 100)); return <section className="glass mt-6 rounded-2xl border border-yellow-400/10 bg-yellow-400/[.025] p-6 md:p-7"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold tracking-[.16em] text-yellow-300">VOUCHER DO MÊS {progress?.cycle ? `· ${progress.cycle}` : ''}</p><h2 className="mt-2 text-2xl font-black">{reached ? 'Meta elegível atingida 🎉' : 'Seu progresso para o voucher'}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-400">Seu nível exige <b className="text-neutral-200">{hours(required)} elegíveis</b> neste ciclo. Só contam dias com pelo menos 2h aprovadas, limitadas a 2h de crédito por dia.</p></div><div className="rounded-2xl border border-white/10 bg-black/20 px-5 py-3 text-right"><p className="text-[10px] font-bold tracking-widest text-neutral-500">CRÉDITO ELEGÍVEL</p><p className="mt-1 text-2xl font-black text-yellow-200">{hours(eligible)} <span className="text-sm font-medium text-neutral-500">/ {hours(required)}</span></p></div></div><div className="mt-5 h-3 overflow-hidden rounded-full bg-white/5"><div className={`h-full rounded-full transition-all ${reached ? 'bg-emerald-400' : 'bg-gradient-to-r from-yellow-700 to-yellow-300'}`} style={{width:`${percent}%`}}/></div><div className="mt-3 flex flex-wrap justify-between gap-2 text-sm"><span className="text-neutral-400">{percent}% concluído</span><span className={reached ? 'font-semibold text-emerald-300' : 'text-yellow-100'}>{reached ? 'Você já pode solicitar o voucher pelo painel do Discord.' : `Faltam ${hours(remaining)} elegíveis.`}</span></div><p className="mt-4 border-t border-white/5 pt-3 text-xs leading-5 text-neutral-500">As horas excedentes continuam contando integralmente para as metas e o ranking mensal do site. O voucher depende da solicitação e aprovação da equipe.</p></section> }
function Empty({children}:{children:React.ReactNode}) { return <div className="mt-4 rounded-xl border border-white/5 bg-white/[.02] px-4 py-6 text-center text-sm text-neutral-500">{children}</div> }
