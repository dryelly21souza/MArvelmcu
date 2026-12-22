export async function GET() {
  return Response.json({ error: 'Sem cache remoto configurado ainda.' }, { status: 404 });
}

export async function POST() {
  return Response.json({ ok: true, storage: 'ephemeral' });
}
