/** What the header of a campaign's detail page shows (RW-15). */
export interface CampaignHeaderData {
  name: string;
  tag: string;
  colorSlot: number;
  archived: boolean;
  viewerIsDm: boolean;
  /** `null` while a DM has not picked a role system. */
  systemName: string | null;
  dms: { name: string; isViewer: boolean }[];
  /** Members who are not DMs. */
  playerCount: number;
}

type Translate = (key: string, options?: Record<string, unknown>) => string;

/**
 * The line under the campaign's name: system · DM(s) · number of players, for example
 * «Pathfinder 2e · Máster: Paola (tú), Ana · 6 jugadores». Gender-neutral: nobody's gender is stored.
 *
 * @param {Pick<CampaignHeaderData, "systemName" | "dms" | "playerCount">} data - The campaign's facts.
 * @param {Translate} t - The translator.
 * @returns {string} The subtitle.
 */
export function campaignSubtitle(
  data: Pick<CampaignHeaderData, "systemName" | "dms" | "playerCount">,
  t: Translate,
): string {
  const names = data.dms.map((dm) => (dm.isViewer ? t("campaigns.header.you", { name: dm.name }) : dm.name)).join(", ");
  return [
    data.systemName ?? t("campaigns.header.noSystem"),
    names ? t("campaigns.header.dms", { count: data.dms.length, names }) : null,
    t("campaigns.header.players", { count: data.playerCount }),
  ]
    .filter(Boolean)
    .join(" · ");
}
