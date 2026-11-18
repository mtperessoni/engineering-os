class BaseHistoryProcessor {
  constructor(options = {}) {
    this.includeTotals = options.includeTotals !== false;
    this.sortBy = options.sortBy || 'createdAt';
    this.descending = Boolean(options.descending);
    this.limit = options.limit || null;
    this.groupBy = options.groupBy || null;
    this.transform = options.transform || null;
  }

  process(rows) {
    let result = [...rows];
    result.sort((a, b) => (a[this.sortBy] < b[this.sortBy] ? -1 : 1));
    if (this.descending) result.reverse();
    if (this.limit) result = result.slice(0, this.limit);
    if (!this.includeTotals) {
      result = result.map(({ total, totalLabel, ...rest }) => rest);
    }
    if (this.transform) result = result.map(this.transform);
    return result;
  }
}

module.exports = { BaseHistoryProcessor };
