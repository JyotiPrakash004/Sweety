const {
  resolveReportRange,
  summarize,
  formatRangeLabel,
  buildChartSeries,
} = require('../src/utils/reports');

describe('resolveReportRange', () => {
  const selected = '2026-10-15';

  test('daily uses the selected date only', () => {
    expect(resolveReportRange('daily', selected)).toEqual({
      start: '2026-10-15',
      end: '2026-10-15',
    });
  });

  test('month-to-date runs from the 1st through the selected date', () => {
    expect(resolveReportRange('month-to-date', selected)).toEqual({
      start: '2026-10-01',
      end: '2026-10-15',
    });
  });

  test('monthly covers the whole previous month', () => {
    expect(resolveReportRange('monthly', selected)).toEqual({
      start: '2026-09-01',
      end: '2026-09-30',
    });
  });

  test('monthly handles January crossing into previous year', () => {
    expect(resolveReportRange('monthly', '2026-01-10')).toEqual({
      start: '2025-12-01',
      end: '2025-12-31',
    });
  });
});

describe('summarize', () => {
  test('returns empty stats when there are no readings', () => {
    expect(summarize([])).toEqual({
      count: 0,
      highest: null,
      lowest: null,
      average: null,
    });
  });

  test('computes highest, lowest, average (1 decimal) and count', () => {
    const stats = summarize([
      { value: 100 },
      { value: 110 },
      { value: 121 },
    ]);
    expect(stats).toEqual({
      count: 3,
      highest: 121,
      lowest: 100,
      average: 110.3,
    });
  });
});

describe('formatRangeLabel', () => {
  test('formats the assignment example ranges', () => {
    expect(formatRangeLabel('2026-10-15', '2026-10-15')).toBe('15 Oct 2026');
    expect(formatRangeLabel('2026-10-01', '2026-10-15')).toBe(
      '1 Oct 2026 – 15 Oct 2026'
    );
    expect(formatRangeLabel('2026-09-01', '2026-09-30')).toBe(
      '1 Sep 2026 – 30 Sep 2026'
    );
  });
});

describe('buildChartSeries', () => {
  test('groups readings into daily averages for charts', () => {
    expect(
      buildChartSeries([
        { date: '2026-09-02', value: 100 },
        { date: '2026-09-01', value: 110 },
        { date: '2026-09-01', value: 130 },
      ])
    ).toEqual([
      { date: '2026-09-01', average: 120, count: 2 },
      { date: '2026-09-02', average: 100, count: 1 },
    ]);
  });
});
