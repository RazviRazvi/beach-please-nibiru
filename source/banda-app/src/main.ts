/* BANDA: the V8 mockup is the app (public/mockup, loaded by index.html); this adds the enhanced Story Studio into it. */
import "@fontsource-variable/geist"; // canvas faces for the Beach, Please! reel templates
import "@fontsource-variable/inter-tight"; // canvas faces for the NIBIRU reel templates
import "./brand.css";
import "./story/studio.css";
import { startStudio } from "./story/studio";

startStudio();

// the artist side of the same product, one click away for the demo (outside the phone, wide screens only)
const link = document.createElement("a");
link.href = "/artist.html";
link.target = "_blank";
link.rel = "noopener";
link.className = "banda-artist-link";
link.textContent = "Artist Studio ↗";
document.body.appendChild(link);
