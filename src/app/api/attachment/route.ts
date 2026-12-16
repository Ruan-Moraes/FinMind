import { requireAuthenticatedUser } from '@/features/auth';
import { prisma } from '@/shared/lib/prisma';

export async function GET(request: Request) {
  const user = await requireAuthenticatedUser().catch(() => null);
  if (!user) return new Response(null, { status: 401 });
  const id = new URL(request.url).searchParams.get('id') || '';
  const file = await prisma.attachment.findFirst({ where: { id, transaction: { userId: user.id } } });
  if (!file) return new Response(null, { status: 404 });
  const match = /^data:(image\/(?:png|webp|jpeg)|application\/pdf);base64,(.+)$/.exec(file.fileDataUrl);
  if (!match) return new Response(null, { status: 415 });
  return new Response(Buffer.from(match[2], 'base64'), {
    headers: {
      'Content-Type': match[1],
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
