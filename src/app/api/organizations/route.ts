import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createOrganizationSchema, formatZodError } from "@/lib/validation";

function slugify(name: string) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40) || "city";
}

// POST /api/organizations — create a new organization; caller becomes its ADMIN
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.organizationId) {
    return NextResponse.json({ error: "You already belong to an organization" }, { status: 400 });
  }

  const parsed = createOrganizationSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }
  const { name } = parsed.data;

  const base = slugify(name);
  let slug = base;
  for (let i = 0; await prisma.organization.findUnique({ where: { slug } }); i++) {
    slug = `${base}-${i + 2}`;
  }

  const organization = await prisma.organization.create({
    data: { name: name.trim(), slug },
  });

  await prisma.user.update({
    where: { id: session.user.id },
    data: { organizationId: organization.id, role: "ADMIN" },
  });

  return NextResponse.json({ organization }, { status: 201 });
}

// GET /api/organizations — current user's organization (admin settings page)
export async function GET() {
  const session = await auth();
  if (!session?.user.organizationId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const organization = await prisma.organization.findUnique({
    where: { id: session.user.organizationId },
  });

  return NextResponse.json({ organization });
}

// PATCH /api/organizations — rename the org or rotate its invite code (admin only)
export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user.organizationId || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { name, rotateInviteCode } = await req.json();

  const organization = await prisma.organization.update({
    where: { id: session.user.organizationId },
    data: {
      ...(name?.trim() && { name: name.trim() }),
      ...(rotateInviteCode && { inviteCode: randomUUID() }),
    },
  });

  return NextResponse.json({ organization });
}
