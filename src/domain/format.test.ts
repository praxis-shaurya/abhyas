import { describe, expect, it } from 'vitest';
import { formatClock, formatDuration } from './format';

describe('formatClock', () => {
  it('shows a fresh timer as its full length', () => {
    expect(formatClock(25 * 60_000)).toBe('25:00');
  });

  it('rounds partial seconds up', () => {
    expect(formatClock(59_001)).toBe('01:00');
    expect(formatClock(1)).toBe('00:01');
  });

  it('shows 00:00 at zero and below', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(-5000)).toBe('00:00');
  });
});

describe('formatDuration', () => {
  it('uses minutes under an hour', () => {
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(45 * 60_000 + 59_000)).toBe('45m');
  });

  it('uses hours and padded minutes from an hour up', () => {
    expect(formatDuration(125 * 60_000)).toBe('2h 05m');
  });
});
