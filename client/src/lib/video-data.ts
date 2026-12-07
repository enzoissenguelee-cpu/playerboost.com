export function getYoutubeEmbedUrl(videoUrl?: string, origin?: string) {
  if (!videoUrl) return null;
  try {
    const url = new URL(videoUrl);
    let videoId: string | null = null;
    if (url.hostname === "youtu.be") videoId = url.pathname.slice(1);
    if (url.hostname.endsWith("youtube.com")) {
      videoId = url.searchParams.get("v") || url.pathname.split("/").filter(Boolean).pop() || null;
    }
    if (!videoId) return null;

    const embedUrl = new URL(`https://www.youtube-nocookie.com/embed/${videoId}`);
    const pageOrigin =
      origin ?? (typeof window !== "undefined" ? window.location.origin : undefined);
    if (pageOrigin) {
      embedUrl.searchParams.set("enablejsapi", "1");
      embedUrl.searchParams.set("origin", pageOrigin);
    }
    return embedUrl.toString();
  } catch {
    return null;
  }
}
