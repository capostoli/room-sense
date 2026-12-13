import type { ScanUsage } from './types';

/**
 * The model of the photo scan and the estimate of the cost of one scan.
 * This file has no network code.
 */

export const SCAN_MODEL = 'claude-opus-5-5';

/**
 * List price of the scan model, in US dollars for each million tokens.
 * Source: https://platform.claude.com/docs/en/about-claude/pricing, as recorded on 2026-11-03.
 * The price can change. The Anthropic Console shows the real cost of a scan.
 */
export const SCAN_PRICE_USD_PER_MTOK = { input: 4, output: 20 };
export const SCAN_PRICE_DATE = '2026-11-03';

/** Approximate cost of a scan on the scan model, in US dollars. */
export function scanCostUsd(inputTokens: number, outputTokens: number): number {
  return (
    (inputTokens * SCAN_PRICE_USD_PER_MTOK.input + outputTokens * SCAN_PRICE_USD_PER_MTOK.output) / 1_000_000
  );
}

/** One line of text about the tokens and the cost of a scan, for the user. */
export function describeUsage(usage: ScanUsage): string {
  const tokens = `This scan used ${usage.inputTokens.toLocaleString('en-US')} input tokens and ${usage.outputTokens.toLocaleString('en-US')} output tokens.`;
  const consoleNote = 'The Anthropic Console shows the real cost.';
  // A fallback model has a different price, and a part of the scan can be on the first model.
  if (usage.fallback || usage.model !== SCAN_MODEL) {
    return `${tokens} A different model gave the answer (${usage.model}). The app has no cost estimate for this case. ${consoleNote}`;
  }
  const cost = scanCostUsd(usage.inputTokens, usage.outputTokens);
  return `${tokens} At the list price of ${SCAN_PRICE_DATE}, the estimate of the cost is $${cost.toFixed(2)}. ${consoleNote}`;
}
