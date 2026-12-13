import { describe, expect, it } from 'vitest';
import { describeUsage, SCAN_MODEL, scanCostUsd } from './scanCost';

describe('scan cost', () => {
  it('calculates the cost from the list price', () => {
    // 1 million input tokens at $4 and 1 million output tokens at $20.
    expect(scanCostUsd(1_000_000, 1_000_000)).toBeCloseTo(24, 10);
    expect(scanCostUsd(10_000, 2_000)).toBeCloseTo(0.08, 10);
    expect(scanCostUsd(0, 0)).toBe(0);
  });

  it('gives the tokens and the estimate of the cost for the scan model', () => {
    const text = describeUsage({ model: SCAN_MODEL, fallback: false, inputTokens: 10_000, outputTokens: 2_000 });
    expect(text).toContain('10,000 input tokens');
    expect(text).toContain('2,000 output tokens');
    expect(text).toContain('the estimate of the cost is $0.08');
  });

  it('gives no cost when a different model gave the answer', () => {
    const fallback = describeUsage({ model: 'claude-opus-4-8', fallback: true, inputTokens: 10_000, outputTokens: 2_000 });
    expect(fallback).toContain('claude-opus-4-8');
    expect(fallback).toContain('no cost estimate');
    expect(fallback).not.toContain('$');
    const otherModel = describeUsage({ model: 'claude-opus-4-8', fallback: false, inputTokens: 1, outputTokens: 1 });
    expect(otherModel).not.toContain('$');
  });
});
