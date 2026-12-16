import { NextResponse } from 'next/server';
import { rejectCrossOriginWrite } from '@/shared/lib/request-origin';
import { revalidatePath } from 'next/cache';
import { requireAuthenticatedUser } from '@/features/auth';
import { exportUserSnapshot } from '@/features/dashboard/services/snapshot-export';
import { importUserSnapshot } from '@/features/dashboard/services/snapshot-import';

export const dynamic = 'force-dynamic';

export async function GET() {
  let user;
  try {
    user = await requireAuthenticatedUser();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Sessão não autenticada.';
    return NextResponse.json({ ok: false, error: message }, { status: 401 });
  }

  const result = await exportUserSnapshot(user.id).catch(()=>null);
  if(!result)return NextResponse.json({ok:false,error:'Falha ao validar a cópia. Confira os vínculos e os saldos das faturas.'},{status:409});
  const {json,filename}=result;
  return new NextResponse(json, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}

export async function POST(request: Request) {
  let user;
  try {
    user = await requireAuthenticatedUser();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Sessão não autenticada.';
    return NextResponse.json({ ok: false, error: message }, { status: 401 });
  }

  const blockedOrigin = rejectCrossOriginWrite(request);
  if (blockedOrigin) return blockedOrigin;

  const contentType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    return NextResponse.json({ ok: false, error: 'Envie um snapshot em JSON.' }, { status: 415 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Não foi possível ler o arquivo. Envie um snapshot válido.' },
      { status: 400 }
    );
  }

  const result = await importUserSnapshot(user.id, payload);
  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }

  revalidatePath('/');
  return NextResponse.json(result, { status: 200 });
}
