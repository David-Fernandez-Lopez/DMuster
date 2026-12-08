import Link from "next/link";
import { notFound } from "next/navigation";

import AuthAlert from "@/components/auth/AuthAlert";
import AuthCard from "@/components/auth/AuthCard";
import AuthHeader from "@/components/auth/AuthHeader";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import { getServerTranslation } from "@/i18n/server";
import { isMailConfigured } from "@/lib/env";
import { isResetTokenValid } from "@/lib/passwordResetService";

/**
 * Landing page of a reset link. Shows the new-password form for a redeemable
 * token, or one generic explanation for any unusable one (unknown, used,
 * expired, disabled account) so the page reveals nothing about which it was.
 *
 * @param {{ params: Promise<{ token: string }> }} props - Route params.
 * @returns {Promise<JSX.Element>}
 */
export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  if (!isMailConfigured) {
    notFound();
  }
  const { token } = await params;
  const { t } = await getServerTranslation();
  const valid = await isResetTokenValid(token);

  return (
    <>
      <AuthHeader title={t("common.appName")} motto={t("auth.motto")} />
      <AuthCard title={t("passwordReset.reset.title")}>
        {valid ? (
          <ResetPasswordForm token={token} />
        ) : (
          <>
            <AuthAlert>{t("passwordReset.errors.invalidToken")}</AuthAlert>
            <Link href="/forgot-password" className="inline-flex min-h-[44px] items-center justify-center text-ui font-semibold text-brand hover:underline">
              {t("passwordReset.reset.requestAnother")}
            </Link>
          </>
        )}
      </AuthCard>
    </>
  );
}
