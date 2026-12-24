import { rmSync } from "node:fs"

export default function cleanupOrderTestData() {
  rmSync("test-results/orders-playwright.json", { force: true })
}
