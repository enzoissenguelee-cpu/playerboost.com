import { describe, expect, it } from "vitest";
import { canCreateChallenge, challengeParticipantLabel, getChallengeProgressPercent, toggleChallengeInvite } from "./challenge-data";

describe("weekly challenge data", () => {
  it("calculates bounded progress percentages", () => {
    expect(getChallengeProgressPercent(2, 4)).toBe(50);
    expect(getChallengeProgressPercent(9, 4)).toBe(100);
    expect(getChallengeProgressPercent(-1, 4)).toBe(0);
    expect(getChallengeProgressPercent(1, 0)).toBe(0);
  });

  it("adds and removes invited friends without mutating the selection", () => {
    const selected = [12, 18];
    expect(toggleChallengeInvite(selected, 24)).toEqual([12, 18, 24]);
    expect(toggleChallengeInvite(selected, 12)).toEqual([18]);
    expect(selected).toEqual([12, 18]);
  });

  it("requires a meaningful title, valid target and at least one friend", () => {
    expect(canCreateChallenge("  Finalização  ", 3, [12])).toBe(true);
    expect(canCreateChallenge("Desafio aberto", 3, [], "public")).toBe(true);
    expect(canCreateChallenge("ab", 3, [12])).toBe(false);
    expect(canCreateChallenge("Finalização", 0, [12])).toBe(false);
    expect(canCreateChallenge("Finalização", 3, [])).toBe(false);
  });

  it("labels invitations and completion for the participant view", () => {
    expect(challengeParticipantLabel("invited", true)).toBe("convite recebido");
    expect(challengeParticipantLabel("invited", false)).toBe("convite");
    expect(challengeParticipantLabel("accepted", true)).toBe("a participar");
    expect(challengeParticipantLabel("completed", true)).toBe("concluído");
  });
});
