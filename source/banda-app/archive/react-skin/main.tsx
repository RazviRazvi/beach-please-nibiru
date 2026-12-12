import { createRoot } from "react-dom/client";
import "@fontsource-variable/geist";
import "@fontsource-variable/inter-tight";
import "./fonts.css";
import "./styles.css";
import "./story/story.css";
import "./map.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<App />);
