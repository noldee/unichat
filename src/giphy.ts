const apiKey = import.meta.env.VITE_GIPHY_API_KEY as string | undefined;
export const gifSearchEnabled = Boolean(apiKey);

export type Gif = { id: string; title: string; url: string; preview: string };
type Rendition = { url?: unknown };
type GiphyImage = {
  id?: unknown;
  title?: unknown;
  images?: { fixed_width?: Rendition; fixed_width_small?: Rendition };
};

function giphyMediaUrl(value: unknown) {
  if (typeof value !== "string") return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && url.hostname.endsWith(".giphy.com") && !url.username && !url.password) {
      return url.href;
    }
  } catch { /* Ignore malformed GIF URLs. */ }
}

export async function searchGifs(query: string, signal: AbortSignal): Promise<Gif[]> {
  if (!apiKey) return [];
  const url = new URL("https://api.giphy.com/v1/gifs/search");
  url.search = new URLSearchParams({ api_key: apiKey, q: query, limit: "18", rating: "pg", lang: "es" }).toString();
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    credentials: "omit",
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw new Error("GIPHY no está disponible.");
  const result = await response.json() as { data?: GiphyImage[] };

  return (Array.isArray(result.data) ? result.data : []).slice(0, 18).flatMap((item) => {
    const media = giphyMediaUrl(item?.images?.fixed_width?.url);
    if (!media || typeof item.id !== "string") return [];
    return [{
      id: item.id,
      title: typeof item.title === "string" ? item.title.slice(0, 120) : "GIF de GIPHY",
      url: media,
      preview: giphyMediaUrl(item.images?.fixed_width_small?.url) ?? media,
    }];
  });
}
