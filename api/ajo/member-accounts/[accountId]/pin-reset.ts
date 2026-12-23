type NodeApiHandler = (req: unknown, res: unknown) => Promise<void> | void;

export default async function memberPinResetApiHandler(
  req: unknown,
  res: unknown,
): Promise<void> {
  // Vercel loads this function as CommonJS; import() is required for the ESM bundle.
  // @ts-ignore The generated bundle intentionally has no TypeScript declaration file.
  const { default: handler } = (await import("../../../../artifacts/api-server/dist/vercel.mjs")) as { default: NodeApiHandler };
  await handler(req, res);
}
