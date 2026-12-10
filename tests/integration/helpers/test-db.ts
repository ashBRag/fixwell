import "dotenv/config";
import { createPrismaClient, type PrismaClient } from "@/backend/db/create-client";

/**
 * Returns TEST_DATABASE_URL after checking it is a dedicated test database.
 * Refuses to run against the development database.
 */
export function getTestDatabaseUrl(): string {
  const testUrl = process.env["TEST_DATABASE_URL"];
  if (!testUrl)
    throw new Error(
      "TEST_DATABASE_URL is not set; integration tests need a dedicated test database.",
    );
  if (testUrl === process.env["DATABASE_URL"]) {
    throw new Error("TEST_DATABASE_URL must differ from DATABASE_URL.");
  }
  const dbName = new URL(testUrl).pathname.replace(/^\//, "");
  if (!/test/i.test(dbName)) {
    throw new Error("Refusing to run: the TEST_DATABASE_URL database name must contain 'test'.");
  }
  return testUrl;
}

export function createTestPrisma(): PrismaClient {
  return createPrismaClient(getTestDatabaseUrl());
}
