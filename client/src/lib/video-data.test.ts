import { describe, expect, it } from "vitest";
import { getYoutubeEmbedUrl } from "./video-data";

describe("exercise video links", () => {
  it("converts YouTube watch links to privacy-enhanced embeds", () => {
    expect(getYoutubeEmbedUrl("https://www.youtube.com/watch?v=abc123")).toBe("https://www.youtube-nocookie.com/embed/abc123");
    expect(getYoutubeEmbedUrl("https://youtu.be/abc123")).toBe("https://www.youtube-nocookie.com/embed/abc123");
  });

  it("adds the embedding origin when available", () => {
    expect(getYoutubeEmbedUrl("https://www.youtube.com/watch?v=abc123", "https://playerboost.example"))
      .toBe("https://www.youtube-nocookie.com/embed/abc123?enablejsapi=1&origin=https%3A%2F%2Fplayerboost.example");
  });

  it("does not embed unsupported or invalid links", () => {
    expect(getYoutubeEmbedUrl("https://vimeo.com/123")).toBeNull();
    expect(getYoutubeEmbedUrl("not-a-url")).toBeNull();
  });
});
