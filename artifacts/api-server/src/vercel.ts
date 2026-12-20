import type { Request, Response } from "express";
import app from "./app";
import { bootstrapOwner } from "./lib/ajo/auth";

let initialization: Promise<void> | undefined;

function initializeOnce(): Promise<void> {
  if (!initialization) {
    initialization = bootstrapOwner().catch((error: unknown) => {
      initialization = undefined;
      throw error;
    });
  }
  return initialization;
}

function ensureApiPrefix(req: Request): void {
  const url = req.url || "/";
  const path = url.split("?", 1)[0] || "/";
  if (path === "/api" || path.startsWith("/api/")) return;

  const queryIndex = url.indexOf("?");
  const query = queryIndex >= 0 ? url.slice(queryIndex) : "";
  const prefixedPath = path === "/" ? "/api" : `/api${path}`;
  req.url = `${prefixedPath}${query}`;
}

export default async function vercelHandler(
  req: Request,
  res: Response,
): Promise<void> {
  await initializeOnce();
  ensureApiPrefix(req);
  app(req, res);
}
