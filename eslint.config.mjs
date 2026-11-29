import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Prisma-generated client (not authored code).
    "src/generated/**",
    // Local design handoffs (gitignored, not app code).
    "design/**",
    // Rework and Crónica handoffs: reference code and prototypes, not app code.
    "docs/**",
  ]),
]);

export default eslintConfig;
