import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * Architectural boundaries (see CLAUDE.md "Folder boundaries").
 * UI stays presentational and frontend-safe; backend stays free of UI;
 * domain stays pure; pages/route handlers reach data only through services.
 */
const backendOnly = [
  "@/backend/*",
  "@/backend/**",
  "**/backend/**",
  "@/generated/**",
  "**/generated/**",
  "server-only",
  "pg",
  "@prisma/*",
];

const restrict = (group, message) => ({
  "no-restricted-imports": ["error", { patterns: [{ group, message }] }],
});

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "src/generated/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "no-console": ["error", { allow: ["warn", "error"] }],
    },
  },
  {
    files: ["src/components/**", "src/lib/**"],
    rules: restrict(
      backendOnly,
      "UI components and src/lib must stay frontend-safe: talk to the backend over the HTTP API, never import backend/database modules.",
    ),
  },
  {
    files: ["src/backend/**"],
    rules: restrict(
      ["react", "react-dom", "@/components/**", "**/components/**", "@/app/**"],
      "Backend modules must not depend on UI code.",
    ),
  },
  {
    files: ["src/backend/domain/**"],
    rules: restrict(
      [
        "@/backend/db/**",
        "@/backend/repositories/**",
        "@/backend/services/**",
        "@/backend/http/**",
        "**/db/**",
        "**/repositories/**",
        "**/services/**",
        "@/generated/**",
        "**/generated/**",
        "pg",
        "@prisma/*",
        "next",
        "next/*",
        "react",
      ],
      "Domain code is pure business rules: no persistence, framework or UI imports.",
    ),
  },
  {
    files: ["src/app/**"],
    rules: restrict(
      [
        "@/backend/db/**",
        "@/backend/repositories/**",
        "@/generated/**",
        "**/generated/**",
        "pg",
        "@prisma/*",
      ],
      "Pages and route handlers call services; they never touch the database or repositories directly.",
    ),
  },
  {
    files: ["prisma/seed.ts", "tests/**", "scripts/**"],
    rules: { "no-console": "off" },
  },
]);
