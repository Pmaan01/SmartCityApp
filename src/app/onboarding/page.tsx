import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import OnboardingForm from "./OnboardingForm";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const session = await auth();
  if (!session) redirect("/auth/signin");
  if (session.user.organizationId) redirect("/dashboard");

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-10 w-full max-w-md">
        <h1 className="text-2xl font-bold text-gray-900 mb-2 text-center">Welcome to SmartCity</h1>
        <p className="text-gray-500 text-sm mb-8 text-center">
          Create a workspace for your city, or join one with an invite code.
        </p>
        <OnboardingForm />
      </div>
    </main>
  );
}
