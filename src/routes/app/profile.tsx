import { createFileRoute } from "@tanstack/react-router";
import { Profile } from "@/components/profile/profile";

function ProfilePage() {
  return (
    <Profile.Root>
      <Profile.Account />
      <Profile.Password />
      <Profile.Pin />
    </Profile.Root>
  );
}

export const Route = createFileRoute("/app/profile")({
  component: ProfilePage,
});
