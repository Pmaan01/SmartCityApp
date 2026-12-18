import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Google from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";
import type { Role, Plan } from "@prisma/client";
import { sendEmail } from "@/lib/notifications";
import { welcomeEmail } from "@/lib/email-templates";
type DBUser = {
  role?: Role;
  phone?: string | null;
  organizationId?: string | null;
  organization?: { name: string; slug: string; plan: Plan } | null;
};

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma),
  trustHost: true,
  logger: {
    error: (e) => console.error("[auth]", e),
  },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID!,
      clientSecret: process.env.AUTH_GOOGLE_SECRET!,
    }),
  ],
  callbacks: {
    async session({ session, user }) {
      if (session.user) {
        const dbUser = user as DBUser;
        session.user.id = user.id;
        session.user.role = dbUser.role ?? "CITIZEN";
        session.user.phone = dbUser.phone ?? null;
        session.user.organizationId = dbUser.organizationId ?? null;

        if (dbUser.organizationId) {
          const org = await prisma.organization.findUnique({
            where: { id: dbUser.organizationId },
            select: { name: true, slug: true, plan: true },
          });
          session.user.organizationName = org?.name ?? null;
          session.user.organizationSlug = org?.slug ?? null;
          session.user.organizationPlan = org?.plan ?? null;
        } else {
          session.user.organizationName = null;
          session.user.organizationSlug = null;
          session.user.organizationPlan = null;
        }
      }
      return session;
    },
  },
  pages: {
    signIn: "/auth/signin",
  },
  events: {
    createUser: async ({ user }) => {
      if (!user.email) return;
      const appUrl = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL ?? "";
      const { subject, html } = welcomeEmail({ userName: user.name ?? "", appUrl });
      sendEmail(user.email, subject, html).catch(() => {});
    },
  },
});

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      role: Role;
      phone?: string | null;
      organizationId: string | null;
      organizationName: string | null;
      organizationSlug: string | null;
      organizationPlan: Plan | null;
    };
  }
}
