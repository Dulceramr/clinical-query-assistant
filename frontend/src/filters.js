// Dashboard filters. A patient can match several filters at once.
export const FILTERS = [
  { id: 'all', label: 'All', countKey: 'total' },
  { id: 'clean', label: 'Clean', countKey: 'clean' },
  { id: 'missing', label: 'Missing data', countKey: 'missing_data' },
  { id: 'errors', label: 'Errors', countKey: 'errors' },
  { id: 'review', label: 'Needs review', countKey: 'needs_review' },
]

const MATCHERS = {
  all: () => true,
  clean: (p) => p.status === 'clean',
  missing: (p) => p.has_missing_data,
  errors: (p) => p.has_errors,
  review: (p) => p.needs_review,
}

export function filterPatients(patients, filterId) {
  return patients.filter(MATCHERS[filterId])
}
