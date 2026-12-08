import { notFound } from "next/navigation";

import AuthCard from "@/components/auth/AuthCard";
import AuthHeader from "@/components/auth/AuthHeader";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import { getServerTranslation } from "@/i18n/server";
import { isMailConfigured } from "@/lib/env";

/**
 * Forgot-password page, reached from the login page. 404 when SMTP is not
 * configured, since no email could be sent.
 *
 * @returns {Promise<JSX.Element>}
 */
export default async function ForgotPasswordPage() {
  if (!isMailConfigured) {
    notFound();
  }
  const { t } = await getServerTranslation();

  return (
    <>
      <AuthHeader title={t("common.appName")} motto={t("auth.motto")} />
      <AuthCard title={t("passwordReset.forgot.title")}>
        <ForgotPasswordForm />
      </AuthCard>
    </>
  );
}
