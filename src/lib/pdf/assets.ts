import fs from "fs";
import path from "path";

const FALLBACK_LOGO = path.join(process.cwd(), "public", "brand", "logo.png");

const dataUriCache = new Map<string, string>();

function mimeFor(file: string): string {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  if (ext === ".svg") return "image/svg+xml";
  return "image/png";
}

/**
 * React-PDF cannot read a web path ("/brand/logo.png"), and on Windows an
 * absolute path is handed to `fetch` and fails. Inlining the bytes as a data
 * URI is the one form every renderer accepts.
 */
function toDataUri(file: string): string | null {
  const cached = dataUriCache.get(file);
  if (cached) return cached;
  try {
    const bytes = fs.readFileSync(file);
    const uri = `data:${mimeFor(file)};base64,${bytes.toString("base64")}`;
    dataUriCache.set(file, uri);
    return uri;
  } catch {
    return null;
  }
}

/**
 * Resolves the logo a PDF should print: the company's own logo when it is an
 * http(s)/data URI, otherwise the bundled First Step brand mark.
 */
export function resolveCompanyLogo(logo?: string | null): string | null {
  if (logo && (/^https?:\/\//i.test(logo) || logo.startsWith("data:"))) {
    return logo;
  }
  if (logo && logo.startsWith("/")) {
    const resolved = toDataUri(
      path.join(process.cwd(), "public", logo.replace(/^\/+/, ""))
    );
    if (resolved) return resolved;
  }
  return toDataUri(FALLBACK_LOGO);
}
