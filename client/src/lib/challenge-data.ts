export type ChallengeParticipantStatus = "invited" | "accepted" | "declined" | "completed";

export function getChallengeProgressPercent(progress: number, target: number) {
  if (!Number.isFinite(progress) || !Number.isFinite(target) || target <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((progress / target) * 100)));
}

export function toggleChallengeInvite(selectedIds: number[], userId: number) {
  return selectedIds.includes(userId)
    ? selectedIds.filter((id) => id !== userId)
    : [...selectedIds, userId];
}

export function canCreateChallenge(title: string, target: number, friendIds: number[], visibility: "public" | "private" = "private") {
  return title.trim().length >= 3 && title.trim().length <= 120 && Number.isInteger(target) && target >= 1 && target <= 1000 && (visibility === "public" || friendIds.length > 0);
}

export function challengeParticipantLabel(status: ChallengeParticipantStatus, isMe: boolean) {
  if (status === "completed") return "concluído";
  if (status === "invited") return isMe ? "convite recebido" : "convite";
  if (status === "declined") return "recusado";
  return isMe ? "a participar" : "aceite";
}
