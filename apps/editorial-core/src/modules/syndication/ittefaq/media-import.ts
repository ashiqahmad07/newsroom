import type { RequestContext } from "../../../common/auth/auth.types";
import { AssetsService } from "../../media/assets.service";
import type { ParsedArticle } from "./types";

export type MediaImportResult = {
  assetIdByUrl: Map<string, string>;
  heroAssetId?: string;
  failures: { url: string; error: string }[];
};

function filenameFromUrl(url: string): string {
  try {
    const path = new URL(url).pathname;
    const base = path.split("/").pop() || "image.jpg";
    return base.includes(".") ? base : `${base}.jpg`;
  } catch {
    return "image.jpg";
  }
}

export async function importArticleImages(
  parsed: ParsedArticle,
  assets: AssetsService,
  ctx: RequestContext,
  fetchBinary: (url: string) => Promise<{ buffer: Buffer; contentType: string }>,
): Promise<MediaImportResult> {
  const assetIdByUrl = new Map<string, string>();
  const failures: { url: string; error: string }[] = [];
  const urls = new Set<string>();

  if (parsed.heroImageUrl) urls.add(parsed.heroImageUrl);
  for (const b of parsed.blocks) {
    if (b.type === "image") urls.add(b.src);
  }

  let heroAssetId: string | undefined;

  for (const url of urls) {
    try {
      const { buffer, contentType } = await fetchBinary(url);
      const filename = filenameFromUrl(url);
      const created = await assets.create(
        {
          kind: "image",
          mime: contentType || "image/jpeg",
          filename,
        },
        ctx,
      );
      if (!created.asset) throw new Error("Asset create returned empty row");
      await assets.saveUpload(
        created.asset.id,
        {
          buffer,
          size: buffer.length,
          mimetype: contentType || "image/jpeg",
          originalname: filename,
        },
        ctx,
      );
      assetIdByUrl.set(url, created.asset.id);
      if (url === parsed.heroImageUrl) heroAssetId = created.asset.id;
    } catch (err) {
      failures.push({
        url,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return {
    assetIdByUrl,
    failures,
    ...(heroAssetId ? { heroAssetId } : {}),
  };
}
