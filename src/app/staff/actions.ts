'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { botApiPatch } from '@/lib/bot-api';

const validLevels = new Set(['LEVEL_1', 'LEVEL_2', 'LEVEL_3', 'LEVEL_4']);

export async function updateStreamer(formData: FormData) {
  const session = await auth();
  const user = session?.user as (NonNullable<typeof session>['user'] & { isStaff?: boolean }) | undefined;
  if (!user?.isStaff) throw new Error('Apenas staff pode editar streamers.');

  const id = String(formData.get('id') ?? '');
  const level = String(formData.get('level') ?? '');
  const active = formData.get('active') === 'on';
  if (!id || (level && !validLevels.has(level))) throw new Error('Dados inválidos para atualizar o streamer.');

  await botApiPatch(`staff/streamers/${encodeURIComponent(id)}`, { level: level || null, active });
  revalidatePath('/staff');
}
