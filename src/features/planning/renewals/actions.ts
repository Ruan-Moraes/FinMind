'use server';
import { revalidatePath } from 'next/cache';
import { requireAuthenticatedUser } from '@/features/auth';
import { persistPlan } from './store';
import type { Version } from './model';

export async function saveRenewals(version: Version) {
  const user = await requireAuthenticatedUser();
  const saved = await persistPlan(user.id, version);
  if (saved) revalidatePath('/');
  return saved;
}
