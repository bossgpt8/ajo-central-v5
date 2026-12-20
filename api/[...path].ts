// The Vercel build creates this bundled ESM file before it type-checks the API function.
// @ts-ignore The generated bundle intentionally has no TypeScript declaration file.
import handler from "../artifacts/api-server/dist/vercel.mjs";

export default handler;
