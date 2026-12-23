import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { randomUUID } from "crypto";

// Dev-only endpoint used by Playwright to create a real DB session without Google OAuth.
// Never available in production.
export async function GET(req: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available" }, { status: 403 });
  }

  const roleParam = req.nextUrl.searchParams.get("role");
  const role = roleParam === "ADMIN" || roleParam === "WORKER" ? roleParam : "CITIZEN";
  const email = req.nextUrl.searchParams.get("email") ?? "playwright@test.local";

  const organization = await prisma.organization.upsert({
    where: { slug: "playwright-test" },
    update: {},
    create: { name: "Playwright Test City", slug: "playwright-test" },
  });

  const user = await prisma.user.upsert({
    where: { email },
    update: { organizationId: organization.id, role },
    create: {
      email,
      name: role === "ADMIN" ? "Playwright Admin" : "Playwright Tester",
      role,
      organizationId: organization.id,
    },
  });

  const sessionToken = randomUUID();
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: { sessionToken, userId: user.id, expires },
  });

  const appUrl = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const response = NextResponse.redirect(new URL("/dashboard", appUrl));

  response.cookies.set("authjs.session-token", sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    expires,
    path: "/",
  });

  return response;
}
