import { describe, expect, it } from 'vitest';
import { upgradeSave } from './game';
import { DAILY_GOALS, XP_RULES } from '../lib/xp';

describe('XP rebalance: old saves', () => {
  it('scales an old daily goal to the same choice once', () => {
    expect(upgradeSave({ dailyGoal: 20 })).toEqual({ dailyGoal: 10, xpRules: XP_RULES });
    expect(upgradeSave({ dailyGoal: 40 }).dailyGoal).toBe(20);
    expect(upgradeSave({ dailyGoal: 100 }).dailyGoal).toBe(50);
    // already upgraded: left alone (20 is now "Regular")
    expect(upgradeSave({ dailyGoal: 20, xpRules: XP_RULES }).dailyGoal).toBe(20);
  });
  it('every goal on offer is one of the new ones', () => {
    expect(DAILY_GOALS.map((g) => g.xp)).toEqual([10, 20, 30, 50]);
  });
});
