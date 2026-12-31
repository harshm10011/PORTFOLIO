import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";

// Mount once (avoid double WebGL context / EffectComposer allocation in dev mode)
createRoot(document.getElementById("root")).render(<App />);
