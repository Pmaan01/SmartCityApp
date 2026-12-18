import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import SettingsForm from "./SettingsForm";

export default async function AdminSettingsPage() {
  const session = await auth();
  const organization = await prisma.organization.findUnique({
    where: { id: session!.user.organizationId! },
  });

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-xl font-bold text-white">Organization Settings</h1>
      <SettingsForm organization={JSON.parse(JSON.stringify(organization))} />
    </div>
  );
}
