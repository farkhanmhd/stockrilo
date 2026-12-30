import {
  Archive01Icon,
  ChartColumnIcon,
  Clock01Icon,
  DashboardSquare01Icon,
  Download01Icon,
  FavouriteIcon,
  Invoice01Icon,
  Menu01Icon,
  PackageIcon,
  SlidersHorizontalIcon,
  Store01Icon,
  UserGroupIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";

export const navigationGroups = [
  {
    labelKey: "layouts.sidebar.sell",
    items: [
      {
        labelKey: "layouts.sidebar.dashboard",
        icon: DashboardSquare01Icon,
        slug: "",
      },
      {
        labelKey: "layouts.sidebar.pointOfSale",
        icon: Store01Icon,
        slug: "point-of-sales",
      },
      {
        labelKey: "layouts.sidebar.transactions",
        icon: Invoice01Icon,
        slug: "transactions",
      },
    ],
  },
  {
    labelKey: "layouts.sidebar.catalog",
    items: [
      {
        labelKey: "layouts.sidebar.products",
        icon: PackageIcon,
        slug: "products",
      },
      {
        labelKey: "layouts.sidebar.categories",
        icon: Menu01Icon,
        slug: "categories",
      },
      {
        labelKey: "layouts.sidebar.modifiers",
        icon: SlidersHorizontalIcon,
        slug: "modifiers",
      },
      {
        labelKey: "layouts.sidebar.inventory",
        icon: Archive01Icon,
        slug: "inventory",
      },
    ],
  },
  {
    labelKey: "layouts.sidebar.customers",
    items: [
      {
        labelKey: "layouts.sidebar.customers",
        icon: UserIcon,
        slug: "customers",
      },
      {
        labelKey: "layouts.sidebar.loyalty",
        icon: FavouriteIcon,
        slug: "loyalty",
      },
      {
        labelKey: "layouts.sidebar.pointsHistory",
        icon: Clock01Icon,
        slug: "points-history",
      },
    ],
  },
  {
    labelKey: "layouts.sidebar.manage",
    items: [
      {
        labelKey: "layouts.sidebar.reports",
        icon: ChartColumnIcon,
        slug: "reports",
      },
      { labelKey: "layouts.sidebar.users", icon: UserGroupIcon, slug: "users" },
      {
        labelKey: "layouts.sidebar.backupAndRestore",
        icon: Download01Icon,
        slug: "backup-and-restore",
      },
    ],
  },
] as const;

export const profileItem = {
  labelKey: "layouts.sidebar.profile",
  slug: "profile",
} as const;
