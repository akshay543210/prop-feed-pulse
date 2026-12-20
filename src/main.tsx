import { hydrateRoot } from "react-dom/client";
import { App } from "./App";
import "./pfk/style.css";
hydrateRoot(
  document.getElementById("root")!,
  <App page={JSON.parse(document.getElementById("page")!.textContent!)} />,
);
