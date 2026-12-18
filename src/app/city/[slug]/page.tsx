import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import PublicMap from "@/app/map/PublicMap";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const organization = await prisma.organization.findUnique({ where: { slug }, select: { name: true } });
  return { title: organization ? `${organization.name} — Issue Map` : "City Issue Map" };
}

export default async function PublicCityMapPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const organization = await prisma.organization.findUnique({ where: { slug } });
  if (!organization) notFound();

  const issues = await prisma.issue.findMany({
    where: { status: { not: "CLOSED" }, organizationId: organization.id },
    select: {
      id: true,
      title: true,
      category: true,
      status: true,
      priority: true,
      lat: true,
      lng: true,
      address: true,
      createdAt: true,
    },
  });

  return (
    <main className="h-screen flex flex-col">
      <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between flex-shrink-0">
        <Link href="/" className="font-bold text-indigo-600 text-lg">SmartCity</Link>
        <h1 className="text-sm font-semibold text-gray-700">
          {organization.name} — {issues.length} open issue{issues.length !== 1 ? "s" : ""}
        </h1>
        <Link href="/auth/signin" className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 transition">
          Report an Issue
        </Link>
      </div>
      <div className="flex-1">
        <PublicMap issues={issues} />
      </div>
    </main>
  );
}
