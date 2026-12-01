import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

// Safari can run this module before the stylesheet applies, and the canvas code reads colours from CSS
// variables at mount (an empty colour throws there). Wait until the variables resolve.
const stylesReady = () => getComputedStyle(document.documentElement).getPropertyValue("--map-lawn").trim() !== "";
// The first card in index.html stays up until the loading screen has painted (LoadingIsland), or, arriving by the
// campfire, until the world is ready (App).
const mount = () => createRoot(document.getElementById("root")!).render(<App />);
const waitForStyles = () => (stylesReady() ? mount() : requestAnimationFrame(waitForStyles));
waitForStyles();
