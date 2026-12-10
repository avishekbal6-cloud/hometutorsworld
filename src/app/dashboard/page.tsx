import { redirect } from "next/navigation";
import { getCurrentUser, roleHome } from "@/lib/auth";

// One address for "my dashboard": sends each user to the one for their role.
export default async function DashboardPage() {
  const user = await getCurrentUser();
  redirect(roleHome[user.role]);
}
