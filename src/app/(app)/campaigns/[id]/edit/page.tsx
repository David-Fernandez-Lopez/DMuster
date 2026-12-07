import { redirect } from "next/navigation";

/**
 * The old «Editar campaña» address: it is the Ajustes tab since RW-15, which does its own permission checks.
 *
 * @param {{ params: Promise<{ id: string }> }} props
 * @returns {Promise<never>}
 */
export default async function EditCampaignRedirect({ params }: { params: Promise<{ id: string }> }): Promise<never> {
  const { id } = await params;
  redirect(`/campaigns/${id}/settings`);
}
