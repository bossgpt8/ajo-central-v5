import App from "./App";
import "./styles.css";
import "./theme.css";

export function V5Preview() {
  if (typeof window !== "undefined") {
    const authPreview = new URLSearchParams(window.location.search).get("auth");
    if (authPreview) sessionStorage.removeItem("ajo_token");
    else if (!sessionStorage.getItem("ajo_token")) sessionStorage.setItem("ajo_token", "visual-demo-only");
  }

  return <App />;
}
