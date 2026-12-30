import { createFileRoute, notFound } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { navigationGroups, profileItem } from "@/lib/app-navigation";

const sections = [
  ...navigationGroups.flatMap((group) => [...group.items]),
  profileItem,
];

function SectionPage() {
  const { t } = useTranslation();
  const labelKey = Route.useLoaderData();
  return <h1 className="text-xl font-semibold">{t(labelKey)}</h1>;
}

export const Route = createFileRoute("/app/$section")({
  component: SectionPage,
  loader: ({ params }) => {
    const section = sections.find((item) => item.slug === params.section);
    if (!section) {
      throw notFound();
    }
    return section.labelKey;
  },
});
