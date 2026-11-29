import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const id = Number(((await req.json().catch(() => null)) as { id?: unknown } | null)?.id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ ok: false }, { status: 400 });
  await prisma.product.update({ where: { id }, data: { views: { increment: 1 } } }).catch(() => {});
  return NextResponse.json({ ok: true });
}
