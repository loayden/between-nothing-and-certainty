import React from "react"
import ReactDOM from "react-dom/client"
import App from "./App"
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css"
import "@fontsource/ibm-plex-sans-arabic/arabic-500.css"
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css"
import "@fontsource/noto-naskh-arabic/arabic-400.css"
import "@fontsource/noto-naskh-arabic/arabic-500.css"
import "@fontsource/noto-naskh-arabic/arabic-600.css"
import "@fontsource/amiri/arabic-400.css"
import "@fontsource/amiri/arabic-700.css"
import "@fontsource/amiri/latin-400.css"
import "@fontsource/amiri/latin-700.css"
import "./styles.css"

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
