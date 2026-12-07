import ArchivedSeal from "@/components/ui/ArchivedSeal";
import CampaignBadge from "@/components/ui/CampaignBadge";
import WoodHeader from "@/components/ui/WoodHeader";
import { campaignSubtitle, type CampaignHeaderData } from "@/lib/campaignHeader";

interface CampaignHeaderProps {
  data: CampaignHeaderData;
  t: (key: string, options?: Record<string, unknown>) => string;
}

/**
 * The wooden header of a campaign's detail page (RW-15): its badge, its name as the page's heading, system, DMs and number of
 * players, and the seal when it is archived.
 *
 * @param {CampaignHeaderProps} props
 * @returns {JSX.Element}
 */
export default function CampaignHeader({ data, t }: CampaignHeaderProps) {
  return (
    <WoodHeader
      as="h1"
      wrap
      title={data.name}
      subtitle={campaignSubtitle(data, t)}
      avatar={<CampaignBadge tag={data.tag} colorSlot={data.colorSlot} shape="circle" />}
      actions={data.archived ? <ArchivedSeal label={t("campaigns.archivedBadge")} /> : undefined}
    />
  );
}
