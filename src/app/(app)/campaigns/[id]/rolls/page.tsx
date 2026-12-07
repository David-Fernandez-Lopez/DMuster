import { notFound, redirect } from "next/navigation";

import DiceEventsView from "@/components/dice/DiceEventsView";
import { auth } from "@/lib/auth";
import { getCampaignForUser } from "@/lib/campaignService";

type CampaignRollsPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * The campaign's critical/fumble log tab. Any member may open it; non-members (and
 * unknown ids) get the not-found page, hiding the campaign's existence.
 *
 * @param {CampaignRollsPageProps} props - Route props with the async `params` and `searchParams`.
 * @returns {Promise<JSX.Element>}
 */
export default async function CampaignRollsPage({ params, searchParams }: CampaignRollsPageProps) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const { id } = await params;
  if (!(await getCampaignForUser(id, session.user.id))) {
    notFound();
  }

  return (
    <DiceEventsView
      viewerId={session.user.id}
      searchParams={await searchParams}
      basePath={`/campaigns/${id}/rolls`}
      scopedCampaignId={id}
    />
  );
}
