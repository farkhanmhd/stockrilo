import { createFileRoute } from "@tanstack/react-router";
import { CreateUserDialog } from "@/components/users/user-dialog";
import { UserList } from "@/components/users/user-list";

function UsersPage() {
  return (
    <UserList.Root>
      <UserList.Toolbar>
        <UserList.Search />
        <CreateUserDialog />
      </UserList.Toolbar>
      <UserList.Rows />
      <UserList.Pagination />
    </UserList.Root>
  );
}
export const Route = createFileRoute("/app/users/")({ component: UsersPage });
