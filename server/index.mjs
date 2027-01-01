import { createReadStream } from "node:fs"
import { readFile, stat } from "node:fs/promises"
import { createServer } from "node:http"
import { extname, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { createOrdersHandler } from "./orders.mjs"

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)))
const distRoot = resolve(projectRoot, "dist")
const handleOrdersRequest = await createOrdersHandler({ development: false })
const port = Number(process.env.PORT ?? 3000)
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".webp": "image/webp",
  ".xml": "application/xml; charset=utf-8",
  ".woff2": "font/woff2",
}

const server = createServer(async (request, response) => {
  response.setHeader("X-Content-Type-Options", "nosniff")
  response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin")
  response.setHeader("X-Frame-Options", "DENY")
  if (["/api/orders", "/api/shipping-fees"].includes(request.url?.split("?", 1)[0] ?? "")) {
    await handleOrdersRequest(request, response)
    return
  }
  const seoPathname = request.url?.split("?", 1)[0]
  if ((seoPathname === "/sitemap.xml" || seoPathname === "/robots.txt") && (request.method === "GET" || request.method === "HEAD")) {
    try {
      const raw = await readFile(resolve(distRoot, seoPathname.slice(1)), "utf8")
      const proto = String(request.headers["x-forwarded-proto"] ?? "http").split(",")[0].trim()
      const origin = `${proto}://${request.headers.host ?? "localhost"}`
      const body = raw
        .replaceAll("https://between-nothing-and-certainty.example", origin)
        .replaceAll("between-nothing-and-certainty.example", new URL(origin).host)
      response.writeHead(200, {
        "Content-Type": seoPathname.endsWith(".xml") ? "text/xml; charset=utf-8" : "text/plain; charset=utf-8",
        "Content-Length": Buffer.byteLength(body),
        "Cache-Control": "no-cache",
      })
      if (request.method === "HEAD") response.end()
      else response.end(body)
      return
    } catch {
      // fall through to regular static handling
    }
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD", "Cache-Control": "no-store" })
    response.end()
    return
  }

  let pathname
  try { pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname) } catch {
    response.writeHead(400, { "Cache-Control": "no-store" })
    response.end("Bad request")
    return
  }
  const relativePath = pathname === "/" ? "index.html" : pathname.slice(1)
  const filePath = resolve(distRoot, relativePath)
  if (!filePath.startsWith(`${distRoot}${sep}`) && filePath !== distRoot) {
    response.writeHead(404, { "Cache-Control": "no-store" })
    response.end("Not found")
    return
  }
  try {
    const details = await stat(filePath)
    if (!details.isFile()) throw new Error("not a file")
    let start = 0
    let end = details.size - 1
    let partial = false
    if (extname(filePath) === ".pdf" && request.headers.range) {
      const match = /^bytes=(\d*)-(\d*)$/u.exec(request.headers.range)
      if (!match || (!match[1] && !match[2])) {
        response.writeHead(416, { "Content-Range": `bytes */${details.size}`, "Cache-Control": "no-store" })
        response.end()
        return
      }
      if (!match[1]) start = Math.max(0, details.size - Number(match[2]))
      else start = Number(match[1])
      if (match[2] && match[1]) end = Math.min(details.size - 1, Number(match[2]))
      if (start > end || start >= details.size) {
        response.writeHead(416, { "Content-Range": `bytes */${details.size}`, "Cache-Control": "no-store" })
        response.end()
        return
      }
      partial = true
    }
    response.writeHead(partial ? 206 : 200, {
      "Content-Type": mimeTypes[extname(filePath)] ?? "application/octet-stream",
      "Content-Length": end - start + 1,
      "Cache-Control": extname(filePath) === ".html" ? "no-cache" : "public, max-age=31536000, immutable",
      ...(extname(filePath) === ".pdf" ? { "Accept-Ranges": "bytes" } : {}),
      ...(partial ? { "Content-Range": `bytes ${start}-${end}/${details.size}` } : {}),
    })
    if (request.method === "HEAD") response.end()
    else createReadStream(filePath, { start, end }).pipe(response)
  } catch {
    if (extname(pathname)) {
      response.writeHead(404, { "Cache-Control": "no-store" })
      response.end("Not found")
      return
    }
    const indexPath = resolve(distRoot, "index.html")
    try {
      const details = await stat(indexPath)
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Length": details.size, "Cache-Control": "no-cache" })
      if (request.method === "HEAD") response.end()
      else createReadStream(indexPath).pipe(response)
    } catch {
      response.writeHead(503, { "Cache-Control": "no-store" })
      response.end("Build the application before starting the production server.")
    }
  }
})

server.listen(port, "0.0.0.0", () => {
  const address = server.address()
  const actualPort = typeof address === "object" && address ? address.port : port
  process.stdout.write(`Between Nothing and Certainty server listening on ${actualPort}\n`)
})
