import { describe, expect, it } from "vitest";
import { appendUniqueMessage, createSocialPost, filterSocialPosts, formatLastActive, getMessageDeliveryLabel, prepareSocialMessage, searchFriends, seedPosts, toggleSocialLike } from "./social-data";

describe("social data", () => {
  it("filters posts by community tag while keeping the complete feed", () => {
    expect(filterSocialPosts(seedPosts, "TODOS")).toHaveLength(6);
    expect(filterSocialPosts(seedPosts, "TREINO")).toHaveLength(2);
    expect(filterSocialPosts(seedPosts, "DESAFIO")[0].author).toBe("Lara Pires");
  });

  it("creates a local post with a safe fallback author", () => {
    const post = createSocialPost("", "medio", "  Treino concluído  ", "test-post");
    expect(post).toMatchObject({ id: "test-post", author: "Jogador", position: "medio", body: "Treino concluído", tag: "ATUALIZAÇÃO", likes: 0 });
  });

  it("toggles a like without mutating the original feed", () => {
    const original = seedPosts[0];
    const liked = toggleSocialLike(seedPosts, original.id);
    expect(liked[0].likes).toBe(original.likes + 1);
    expect(liked[0].liked).toBe(true);
    expect(seedPosts[0].likes).toBe(original.likes);
    const unliked = toggleSocialLike(liked, original.id);
    expect(unliked[0].likes).toBe(original.likes);
    expect(unliked[0].liked).toBe(false);
  });

  it("finds players by name and excludes the active player", () => {
    expect(searchFriends("ines", "Enzo")[0].name).toBe("Inês Costa");
    expect(searchFriends("enzo", "Enzo")).toHaveLength(0);
    expect(searchFriends("xyz", "Enzo")).toHaveLength(0);
  });

  it("trims and limits private messages", () => {
    expect(prepareSocialMessage("  Olá, vamos treinar?  ")).toBe("Olá, vamos treinar?");
    expect(prepareSocialMessage("x".repeat(520))).toHaveLength(500);
  });

  it("confirms a sent message in cache without creating duplicates", () => {
    const existing = [{ id: 1, body: "Olá" }];
    const confirmed = { id: 2, body: "Até já" };
    expect(appendUniqueMessage(existing, confirmed)).toEqual([...existing, confirmed]);
    expect(appendUniqueMessage([...existing, confirmed], confirmed)).toEqual([...existing, confirmed]);
    expect(appendUniqueMessage(undefined, confirmed)).toEqual([confirmed]);
  });

  it("labels sent messages as sent or read without labeling incoming messages", () => {
    expect(getMessageDeliveryLabel({ fromMe: true })).toBe("ENVIADA");
    expect(getMessageDeliveryLabel({ fromMe: true, readAt: new Date() })).toBe("LIDA");
    expect(getMessageDeliveryLabel({ fromMe: false })).toBe("");
  });

  it("formats recent activity for conversations", () => {
    expect(formatLastActive(new Date())).toBe("ativo agora");
    expect(formatLastActive(null)).toBe("atividade desconhecida");
  });
});
