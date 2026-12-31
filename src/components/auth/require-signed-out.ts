import { redirect } from "@tanstack/react-router";
import { authClient } from "@/modules/auth/auth.client";
import { usersClient } from "@/modules/users/users.client";

export async function requireSignedOut() {
  if (await authClient.GetSession().catch(() => null)) {
    throw redirect({ to: "/app", replace: true });
  }
  if (!(await usersClient.HasUsers().catch(() => true))) {
    throw redirect({ to: "/setup", replace: true });
  }
}
