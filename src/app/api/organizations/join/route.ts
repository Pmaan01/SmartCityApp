import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { joinOrganizationSchema, formatZodError } from "@/lib/validation";

// POST /api/organizations/join — join an existing organization via invite code; caller becomes CITIZEN
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.organizationId) {
    return NextResponse.json({ error: "You already belong to an organization" }, { status: 400 });
  }

  const { ok, retryAfterSeconds } = rateLimit(`join-org:${session.user.id}`, 5, 60_000);
  if (!ok) {
    return NextResponse.json(
      { error: "Too many attempts — please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
    );
  }

  const parsed = joinOrganizationSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }
  const { inviteCode } = parsed.data;

  const organization = await prisma.organization.findUnique({
    where: { inviteCode },
  });
  if (!organization) {
    return NextResponse.json({ error: "Invalid invite code" }, { status: 404 });
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: { organizationId: organization.id, role: "CITIZEN" },
  });

  return NextResponse.json({ organization });
}
