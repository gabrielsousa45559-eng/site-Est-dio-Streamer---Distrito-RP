import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { botApi, BotApiError, type Report } from '@/lib/bot-api';

export default async function StaffPage() {
  const session = await auth();
  if (!session?.user) redirect('/');
  const user = session.user as typeof session.user & { isStaff?: boolean };
  if (!user.isStaff) redirect('/');
  let weekly: Report | null = null; let monthly: Report | null = null; let issue = '';
  const now = new Date();
  const monday = new Date(now); monday.setUTCHours(0, 0, 0, 0); monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  try { [weekly, monthly] = await Promise.all([botApi<Report>('reports', { from: monday.toISOString() }), botApi<Report>('reports', { from: monthStart.toISOString() })]); } catch (error) { issue = error instanceof BotApiError ? error.message : 'API indisponível.'; }
  return <main className="mx-auto min-h-screen max-w-6xl px-5 py-10"><Link href="/" className="text-sm text-yellow-300">← Site público</Link><div className="mt-8"><p className="text-xs font-bold tracking-[.18em] text-yellow-300">OPERAÇÃO · EQUIPE</p><h1 className="mt-2 text-4xl font-black">Painel administrativo</h1><p className="mt-3 text-neutral-400">Visão geral das atividades da equipe de criadores.</p></div>
    {issue && <div className="glass mt-7 rounded-2xl border-amber-500/20 p-5 text-sm text-amber-100">{issue}</div>}
    {weekly && monthly && <><div className="mt-8 grid gap-4 sm:grid-cols-2"><Period title="Resumo da semana" range="Segunda até agora" report={weekly}/><Period title="Resumo do mês" range={new Date().toLocaleDateString('pt-BR',{month:'long',year:'numeric'})} report={monthly}/></div><div className="mt-8 grid gap-4 md:grid-cols-2"><Summary title="Inscrições · mês" rows={monthly.applications.map(x=>[x.status,x._count])}/><Summary title="Solicitações · mês" rows={monthly.requests.map(x=>[x.status,x._count])}/></div><p className="mt-5 text-xs text-neutral-600">Todos os números são agregados pela API a partir dos registros do bot; nenhuma contagem de demonstração é exibida.</p></>}
    {!issue && !weekly && <div className="glass mt-8 rounded-2xl p-6 text-neutral-400">Conecte a API do bot para carregar relatórios.</div>}
  </main>;
}
function Card({title,value}:{title:string;value:string}) { return <div className="glass rounded-2xl p-5"><p className="text-xs font-bold tracking-widest text-neutral-500">{title.toUpperCase()}</p><p className="mt-3 text-3xl font-black text-yellow-300">{value}</p></div> }
function Summary({title,rows}:{title:string;rows:Array<[string,number]>}) { return <div className="glass rounded-2xl p-6"><h2 className="font-bold">{title}</h2>{rows.length ? rows.map(([key,count])=><p key={key} className="mt-3 flex justify-between border-b border-white/5 pb-2 text-sm"><span className="text-neutral-400">{key}</span><b>{count}</b></p>) : <p className="mt-3 text-sm text-neutral-500">Sem registros no período.</p>}</div> }
function Period({title,range,report}:{title:string;range:string;report:Report}) { const approved=report.metrics.find(x=>x.status==='APPROVED'); const pending=report.metrics.find(x=>x.status==='PENDING'); const rejected=report.metrics.find(x=>x.status==='REJECTED'); return <section className="glass rounded-2xl p-6"><p className="text-xs font-bold tracking-widest text-yellow-300">{range.toUpperCase()}</p><h2 className="mt-2 text-xl font-bold">{title}</h2><div className="mt-5 grid grid-cols-2 gap-3"><Mini title="Horas aprovadas" value={`${((approved?._sum.durationMinutes??0)/60).toFixed(1)}h`}/><Mini title="Métricas aprovadas" value={String(approved?._count??0)}/><Mini title="Métricas pendentes" value={String(pending?._count??0)}/><Mini title="Métricas recusadas" value={String(rejected?._count??0)}/></div><div className="mt-5"><div className="flex justify-between text-xs text-neutral-500"><span>APROVADAS</span><b>{approved?._count??0}</b></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-white/5"><div className="h-full rounded-full bg-yellow-400" style={{width:`${Math.min(100, ((approved?._count??0)/Math.max(1,(approved?._count??0)+(pending?._count??0)+(rejected?._count??0)))*100)}%`}}/></div><div className="mt-2 flex justify-between text-[11px] text-neutral-600"><span>Pendentes: {pending?._count??0}</span><span>Recusadas: {rejected?._count??0}</span></div></div></section> }
function Mini({title,value}:{title:string;value:string}) { return <div className="rounded-xl bg-white/[.035] p-3"><p className="text-[10px] font-semibold tracking-wide text-neutral-500">{title.toUpperCase()}</p><b className="mt-1 block text-lg text-neutral-100">{value}</b></div> }
