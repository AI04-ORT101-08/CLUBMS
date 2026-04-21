import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initAntiDevtools } from "./lib/antiDevtools";

initAntiDevtools();

createRoot(document.getElementById("root")!).render(<App />);
