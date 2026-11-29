import { test as setup, expect } from "@playwright/test";

import { E2E_PASSWORD, E2E_USERS, type E2eUser, storageStatePath } from "./env";
import { signIn } from "./signIn";

for (const user of Object.keys(E2E_USERS) as E2eUser[]) {
  setup(`sign in as ${user}`, async ({ page }) => {
    await signIn(page, E2E_USERS[user].email, E2E_PASSWORD);
    await expect(page).toHaveURL(/\/$/);
    await page.context().storageState({ path: storageStatePath(user) });
  });
}
