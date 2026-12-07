import { describe, expect, it } from "vitest";
import { defaultProgressionSettings, executionLevels, getBestTrainingRecord, getExecutionLevel, getExecutionLevelWithSettings, getPerformanceBonus, getPerformanceScore, getRadarSkillScore, getSkillLevelWithEvidence, getSkillProgressStats, getTrainingHistory, getTrainingXp, trainingItems } from "./player-data";

describe("progression rules", () => {
  it("keeps training XP inside the difficulty interval before bonus", () => {
    expect(getTrainingXp("Básico", 1)).toBeGreaterThanOrEqual(20);
    expect(getTrainingXp("Básico", 1)).toBeLessThanOrEqual(25);
    expect(getTrainingXp("Intermédio", 3)).toBeGreaterThanOrEqual(35);
    expect(getTrainingXp("Intermédio", 3)).toBeLessThanOrEqual(40);
    expect(getTrainingXp("Avançado", 3)).toBeGreaterThanOrEqual(50);
    expect(getTrainingXp("Avançado", 3)).toBeLessThanOrEqual(55);
  });

  it("adds a performance bonus for a strong session", () => {
    expect(getTrainingXp("Intermédio", 5)).toBeGreaterThan(getTrainingXp("Intermédio", 2));
  });

  it("uses intensity as one input and applies bonus at 90 points", () => {
    expect(getPerformanceScore(4)).toBe(85);
    expect(getPerformanceScore(4, { goalReached: "sim", difficulty: "dificil", sets: 5, reps: 12 })).toBeGreaterThanOrEqual(90);
    expect(getPerformanceBonus(4)).toBe(0);
    expect(getPerformanceBonus(4, defaultProgressionSettings, { goalReached: "sim", difficulty: "adequado", sets: 3, reps: 10 })).toBe(4);
    expect(getPerformanceScore(5)).toBe(95);
    expect(getPerformanceBonus(5)).toBe(10);
    expect(getPerformanceBonus(5, { bonus90Xp: 2, bonus95Xp: 6 })).toBe(6);
    expect(getTrainingXp("Avançado", 4, 75, { bonus90Xp: 2, bonus95Xp: 6 }, { goalReached: "sim", difficulty: "dificil", sets: 5, reps: 12 })).toBeGreaterThan(75);
  });

  it("promotes a skill at the defined XP thresholds", () => {
    expect(getExecutionLevel(0)).toBe("Básico");
    expect(getExecutionLevel(100)).toBe("Intermédio");
    expect(getExecutionLevel(250)).toBe("Avançado");
  });

  it("supports administrator-defined promotion thresholds", () => {
    expect(getExecutionLevelWithSettings(80, { intermediateXp: 80, advancedXp: 180 })).toBe("Intermédio");
    expect(getExecutionLevelWithSettings(180, { intermediateXp: 80, advancedXp: 180 })).toBe("Avançado");
    expect(defaultProgressionSettings.basicMaxXp).toBe(25);
  });

  it("requires repeated evidence before promoting a skill", () => {
    expect(getSkillLevelWithEvidence(100, { sessions: 2, averagePerformance: 90, bestPerformance: 95 })).toBe("Básico");
    expect(getSkillLevelWithEvidence(100, { sessions: 3, averagePerformance: 69, bestPerformance: 95 })).toBe("Básico");
    expect(getSkillLevelWithEvidence(100, { sessions: 3, averagePerformance: 70, bestPerformance: 95 })).toBe("Intermédio");
  });

  it("calculates skill evidence from the best result of each exercise", () => {
    const stats = getSkillProgressStats("drible", {
      slalom: [{ date: "A", durationSeconds: 90, sets: 3, reps: 10, rating: 4, performanceScore: 80, note: "" }],
      "drible-básico-2": [{ date: "B", durationSeconds: 80, sets: 3, reps: 10, rating: 4, performanceScore: 90, note: "" }],
    });
    expect(stats).toMatchObject({ sessions: 2, averagePerformance: 85, bestPerformance: 90 });
    expect(getRadarSkillScore(60, stats, "Básico")).toBeGreaterThan(60);
  });

  it("keeps the difficulty component capped and adds a separate performance bonus", () => {
    expect(getTrainingXp("Avançado", 5, 42)).toBe(52);
  });

  it("returns the best performance and uses duration as a tie-breaker", () => {
    const best = getBestTrainingRecord([
      { date: "A", durationSeconds: 90, sets: 3, reps: 10, rating: 5, performanceScore: 82, note: "" },
      { date: "B", durationSeconds: 70, sets: 3, reps: 10, rating: 4, performanceScore: 82, note: "" },
      { date: "C", durationSeconds: 60, sets: 3, reps: 10, rating: 5, performanceScore: 90, note: "" },
    ]);
    expect(best?.date).toBe("C");
  });

  it("builds a dated history entry with exercise metadata", () => {
    const history = getTrainingHistory({ slalom: [{ date: "A", createdAt: 20, durationSeconds: 480, sets: 3, reps: 10, rating: 4, note: "Boa condução", goalReached: "sim", difficulty: "adequado", discomfort: "nao", xpEarned: 25 }] });
    expect(history[0]).toMatchObject({ itemId: "slalom", title: "Slalom com cabeça levantada", skill: "drible", level: "Básico", goalReached: "sim", difficulty: "adequado", discomfort: "nao", xpEarned: 25 });
  });

  it("provides ten exercises for every skill and execution level", () => {
    const counts = trainingItems.reduce<Record<string, number>>((result, item) => {
      const key = `${item.skill}:${item.level}`;
      result[key] = (result[key] || 0) + 1;
      return result;
    }, {});
    ["drible", "passe", "remate", "fisico"].forEach((skill) => executionLevels.forEach((level) => expect(counts[`${skill}:${level}`]).toBe(10)));
    expect(trainingItems).toHaveLength(120);
    expect(trainingItems.every((item) => item.positions.length > 0 && item.maxXp > 0)).toBe(true);
    expect(trainingItems.every((item) => item.videoUrl?.startsWith("https://www.youtube.com/watch?v=") === true)).toBe(true);
  });
});
