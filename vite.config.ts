import { createReadStream, statSync } from "node:fs"
import { resolve } from "node:path"
import { defineConfig } from "vite"

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/react/") || id.includes("/node_modules/react-dom/") || id.includes("/node_modules/scheduler/")) {
            return "react-vendor"
          }
          if (id.includes("/node_modules/lucide-react/")) return "icons"
          if (id.endsWith("/src/content/question-bank.ts")) return "question-bank"
        },
      },
    },
  },
  assetsInclude: ["**/*.pdf"],
  plugins: [{
    name: "encrypted-local-orders",
    async configureServer(server) {
      const pdfPath = resolve(process.cwd(), "private/manuscript.pdf")
      const { createOrdersHandler } = await import("./server/orders.mjs")
      const handleOrdersRequest = await createOrdersHandler({ development: true })
      server.middlewares.use((request, response, next) => {
        const pathname = new URL(request.url ?? "/", "http://localhost").pathname
        if (pathname === "/api/orders" || pathname === "/api/shipping-fees") {
          void handleOrdersRequest(request, response).catch(() => {
            if (!response.headersSent) response.writeHead(500, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" })
            response.end(JSON.stringify({ error: "order_creation_failed", message: "تعذّر حفظ الطلب الآن؛ لم يتم تأكيده." }))
          })
          return
        }
        if (pathname !== "/__dev/source-manuscript.pdf") return next()
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.writeHead(405, { Allow: "GET, HEAD", "Cache-Control": "no-store" })
          response.end()
          return
        }
        let size
        try { size = statSync(pdfPath).size } catch {
          response.writeHead(404, { "Cache-Control": "no-store" })
          response.end("Source manuscript is unavailable in this development workspace.")
          return
        }
        let start = 0
        let end = size - 1
        let partial = false
        if (request.headers.range) {
          const match = /^bytes=(\d*)-(\d*)$/u.exec(request.headers.range)
          if (!match || (!match[1] && !match[2])) {
            response.writeHead(416, { "Content-Range": `bytes */${size}`, "Cache-Control": "no-store" })
            response.end()
            return
          }
          if (!match[1]) start = Math.max(0, size - Number(match[2]))
          else start = Number(match[1])
          if (match[2] && match[1]) end = Math.min(size - 1, Number(match[2]))
          if (start > end || start >= size) {
            response.writeHead(416, { "Content-Range": `bytes */${size}`, "Cache-Control": "no-store" })
            response.end()
            return
          }
          partial = true
        }
        response.writeHead(partial ? 206 : 200, {
          "Content-Type": "application/pdf",
          "Accept-Ranges": "bytes",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
          "Content-Length": String(end - start + 1),
          ...(partial ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}),
        })
        if (request.method === "HEAD") response.end()
        else createReadStream(pdfPath, { start, end }).pipe(response)
      })
    },
  }],
})
