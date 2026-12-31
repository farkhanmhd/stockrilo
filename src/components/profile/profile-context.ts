import { createContext, use } from "react";
import type { useProfile } from "@/modules/users/hooks/use-profile";

export const ProfileContext = createContext<ReturnType<
  typeof useProfile
> | null>(null);
export function useProfileContext() {
  const profile = use(ProfileContext);
  if (!profile) {
    throw new Error("Profile requires Profile.Root");
  }
  return profile;
}
