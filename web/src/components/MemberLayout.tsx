import { redirect, notFound } from "next/navigation";
import { checkHost, identity, Unauthorized } from "@/lib/session";

export default async function MemberLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await checkHost())) notFound();
  try {
    await identity(false);
  } catch (error) {
    if (error instanceof Unauthorized) redirect("/auth");
    throw error;
  }
  return children;
}
