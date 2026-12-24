/** Section 12 of the brief. */
const budgets = [
  { key: 'lcpSeconds', name: 'Largest Contentful Paint', most: 2, unit: ' s' },
  { key: 'cls', name: 'Cumulative Layout Shift', most: 0.05, unit: '' },
  { key: 'tbtMs', name: 'Total Blocking Time', most: 150, unit: ' ms' },
  { key: 'scriptKB', name: 'Our own JavaScript', most: 30, unit: ' KB' },
  { key: 'totalKB', name: 'Everything on first load', most: 400, unit: ' KB' },
  { key: 'performance', name: 'Lighthouse performance', least: 95, unit: '' },
  { key: 'accessibility', name: 'Lighthouse accessibility', least: 100, unit: '' },
  { key: 'bestPractices', name: 'Lighthouse best practices', least: 100, unit: '' },
  { key: 'seo', name: 'Lighthouse SEO', least: 100, unit: '' },
];

/** Every budget with its measurement, as a line to print and whether it is met. */
export function compare(measured, searchable) {
  return budgets
    .filter(({ key }) => searchable || key !== 'seo')
    .map(({ key, name, most = Infinity, least = -Infinity, unit }) => {
      const value = measured[key];
      const limit = Number.isFinite(most) ? `limit ${most}${unit}` : `at least ${least}`;
      return {
        line: `${name}: ${value === undefined ? 'not measured' : `${value}${unit}`}, ${limit}`,
        met: value <= most && value >= least,
      };
    });
}

export function overBudget(measured, searchable) {
  return compare(measured, searchable)
    .filter(({ met }) => !met)
    .map(({ line }) => line);
}
