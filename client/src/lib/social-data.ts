import type { PositionKey } from "@/lib/player-data";

export type SocialPost = {
  id: string;
  author: string;
  position: PositionKey;
  time: string;
  body: string;
  tag: string;
  xp: number;
  likes: number;
  liked?: boolean;
};

export type FriendProfile = { name: string; position: PositionKey; xp: number };

export const friendDirectory: FriendProfile[] = [
  { name: "Inês Costa", position: "defesa", xp: 760 },
  { name: "Mateo Silva", position: "avancado", xp: 685 },
  { name: "Rui Martins", position: "guarda-redes", xp: 590 },
  { name: "Lara Pires", position: "medio", xp: 525 },
  { name: "Diogo Alves", position: "medio", xp: 410 },
  { name: "Beatriz Santos", position: "avancado", xp: 350 },
];

export const seedPosts: SocialPost[] = [
  { id: "mateo-1", author: "Mateo Silva", position: "avancado", time: "há 18 min", body: "Completei 3 séries de finalização por zonas. A decisão no primeiro toque já está mais rápida.", tag: "TREINO", xp: 75, likes: 18 },
  { id: "ines-1", author: "Inês Costa", position: "defesa", time: "há 42 min", body: "Nova melhor marca no sprint 10–20–10. Técnica limpa antes da velocidade.", tag: "PROGRESSO", xp: 50, likes: 12 },
  { id: "rui-1", author: "Rui Martins", position: "guarda-redes", time: "há 1 h", body: "A avaliação de hoje mostrou que preciso de trabalhar mais a distribuição. Já tenho o plano definido.", tag: "REFLEXÃO", xp: 100, likes: 9 },
  { id: "lara-1", author: "Lara Pires", position: "medio", time: "há 2 h", body: "Quem faz o desafio de 20 passes com primeiro toque orientado esta semana?", tag: "DESAFIO", xp: 25, likes: 21 },
  { id: "cr7-1", author: "Cristiano Ronaldo", position: "avancado", time: "há 3 h", body: "A consistência no treino é o que transforma objetivos em resultados.", tag: "REFLEXÃO", xp: 0, likes: 120 },
  { id: "messi-1", author: "Lionel Messi", position: "medio", time: "há 4 h", body: "Primeiro toque, visão e repetição: pequenos detalhes fazem a diferença.", tag: "TREINO", xp: 0, likes: 98 },
];

export function filterSocialPosts(posts: SocialPost[], filter: string) {
  return filter === "TODOS" ? posts : posts.filter((post) => post.tag === filter);
}

export function createSocialPost(author: string, position: PositionKey, body: string, id = `local-${Date.now()}`): SocialPost {
  return { id, author: author.trim() || "Jogador", position, time: "agora", body: body.trim(), tag: "ATUALIZAÇÃO", xp: 0, likes: 0 };
}

export function toggleSocialLike(posts: SocialPost[], id: string) {
  return posts.map((post) => post.id === id ? { ...post, likes: post.likes + (post.liked ? -1 : 1), liked: !post.liked } : post);
}

export function prepareSocialMessage(body: string) {
  return body.trim().slice(0, 500);
}

export function appendUniqueMessage<T extends { id: string | number }>(current: T[] | undefined, message: T) {
  const messages = current || [];
  return messages.some((item) => item.id === message.id) ? messages : [...messages, message];
}

export function getMessageDeliveryLabel(message: { fromMe?: boolean; readAt?: Date | string | null }) {
  if (!message.fromMe) return "";
  return message.readAt ? "LIDA" : "ENVIADA";
}

export function formatLastActive(value: Date | string | null | undefined) {
  if (!value) return "atividade desconhecida";
  const elapsedMinutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (elapsedMinutes < 5) return "ativo agora";
  if (elapsedMinutes < 60) return `ativo há ${elapsedMinutes} min`;
  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) return `ativo há ${elapsedHours} h`;
  return `ativo há ${Math.floor(elapsedHours / 24)} d`;
}

export function searchFriends(query: string, currentName: string) {
  const normalize = (value: string) => value.trim().toLocaleLowerCase("pt-PT").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const normalized = normalize(query);
  if (!normalized) return [] as FriendProfile[];
  return friendDirectory.filter((friend) => normalize(friend.name).includes(normalized) && normalize(friend.name) !== normalize(currentName));
}
