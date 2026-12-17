import { useEffect } from "react";
import App from "./App";
import "./styles.css";
import "./theme.css";

export function V5Fixed() {
  if (typeof window !== "undefined") {
    const authPreview = new URLSearchParams(window.location.search).get("auth");
    if (authPreview) sessionStorage.removeItem("ajo_token");
    else if (!sessionStorage.getItem("ajo_token")) sessionStorage.setItem("ajo_token", "visual-demo-only");
  }

  useEffect(() => {
    const addAccessibleTableLabels = () => {
      document.querySelectorAll<HTMLTableElement>(".table-wrap table").forEach((table) => {
        const headers = Array.from(table.querySelectorAll("thead th"));
        const labels = headers.map((cell, index) => cell.textContent?.trim() || (index === headers.length - 1 ? "Action" : "Details"));
        table.querySelectorAll<HTMLTableRowElement>("tbody tr").forEach((row) => {
          Array.from(row.cells).forEach((cell, index) => {
            if (!cell.dataset.label) cell.dataset.label = labels[index] || "Details";
          });
        });
      });
    };
    addAccessibleTableLabels();
    const observer = new MutationObserver(addAccessibleTableLabels);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return <App />;
}
