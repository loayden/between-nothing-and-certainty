import { readFile } from "node:fs/promises"
import { resolve } from "node:path"

export async function loadLocalEnvironment(path = resolve(process.cwd(), ".env")) {
  let content
  try { content = await readFile(path, "utf8") } catch (error) {
    if (error?.code === "ENOENT") return
    throw error
  }
  for (const line of content.split(/\r?\n/u)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#")) continue
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/u.exec(trimmed)
    if (!match || process.env[match[1]] !== undefined) continue
    let value = match[2].trim()
    if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    } else {
      value = value.replace(/\s+#.*$/u, "")
    }
    process.env[match[1]] = value
  }
}
