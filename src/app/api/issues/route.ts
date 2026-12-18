import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { categorizeIssue } from "@/lib/gemini";
import { canCreateIssue } from "@/lib/plans";
import { rateLimit } from "@/lib/rate-limit";
import { createIssueSchema, formatZodError } from "@/lib/validation";
import type { IssueCategory } from "@prisma/client";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user.organizationId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const category = searchParams.get("category");

  const issues = await prisma.issue.findMany({
    where: {
      organizationId: session.user.organizationId,
      ...(status && { status: status as never }),
      ...(category && { category: category as IssueCategory }),
    },
    include: {
      reportedBy: { select: { id: true, name: true, image: true } },
      assignedTo: { select: { id: true, name: true } },
      _count: { select: { comments: true } },
    },
    orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json(issues);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user.organizationId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { ok, retryAfterSeconds } = rateLimit(`create-issue:${session.user.id}`, 10, 60_000);
  if (!ok) {
    return NextResponse.json(
      { error: "Too many reports submitted — please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
    );
  }

  if (!(await canCreateIssue(session.user.organizationId))) {
    return NextResponse.json(
      { error: "Your organization has reached its monthly issue limit on the Free plan. Upgrade to Pro for unlimited reports." },
      { status: 402 }
    );
  }

  const body = await req.json();
  const parsed = createIssueSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }
  const { title, description, lat, lng, address, photoUrl } = parsed.data;

  // Use Gemini to auto-categorize
  let category: IssueCategory = "OTHER";
  let priority = 1;
  let aiSummary: string | undefined;
  try {
    const ai = await categorizeIssue(description);
    category = ai.category as IssueCategory;
    priority = ai.priority;
    aiSummary = ai.summary;
  } catch {
    if (parsed.data.category) category = parsed.data.category;
  }

  const issue = await prisma.issue.create({
    data: {
      title,
      description,
      category,
      priority,
      aiSummary,
      lat,
      lng,
      address,
      photoUrl,
      reportedById: session.user.id,
      organizationId: session.user.organizationId,
    },
  });

  return NextResponse.json(issue, { status: 201 });
}
