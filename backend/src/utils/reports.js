const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatDisplayDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

function formatRangeLabel(start, end) {
  if (start === end) {
    return formatDisplayDate(start);
  }
  return `${formatDisplayDate(start)} – ${formatDisplayDate(end)}`;
}

function lastDayOfMonth(year, monthIndex0) {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

function resolveReportRange(type, selectedDate) {
  const [year, month] = selectedDate.split('-').map(Number);

  if (type === 'daily') {
    return { start: selectedDate, end: selectedDate };
  }

  if (type === 'month-to-date') {
    const start = `${year}-${String(month).padStart(2, '0')}-01`;
    return { start, end: selectedDate };
  }

  if (type === 'monthly') {
    let prevYear = year;
    let prevMonth = month - 1;
    if (prevMonth === 0) {
      prevMonth = 12;
      prevYear -= 1;
    }
    const start = `${prevYear}-${String(prevMonth).padStart(2, '0')}-01`;
    const lastDay = lastDayOfMonth(prevYear, prevMonth - 1);
    const end = `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return { start, end };
  }

  return null;
}

function summarize(rows) {
  if (!rows || rows.length === 0) {
    return {
      count: 0,
      highest: null,
      lowest: null,
      average: null,
    };
  }

  const values = rows.map((r) => r.value);
  const sum = values.reduce((a, b) => a + b, 0);
  const average = Math.round((sum / values.length) * 10) / 10;

  return {
    count: values.length,
    highest: Math.max(...values),
    lowest: Math.min(...values),
    average,
  };
}

/** Daily averages for line charts (month / month-to-date). */
function buildChartSeries(readings) {
  const byDate = new Map();

  for (const reading of readings) {
    const date = reading.date;
    if (!byDate.has(date)) {
      byDate.set(date, []);
    }
    byDate.get(date).push(reading.value);
  }

  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, values]) => {
      const sum = values.reduce((a, b) => a + b, 0);
      return {
        date,
        average: Math.round((sum / values.length) * 10) / 10,
        count: values.length,
      };
    });
}

module.exports = {
  formatDisplayDate,
  formatRangeLabel,
  resolveReportRange,
  summarize,
  buildChartSeries,
};
