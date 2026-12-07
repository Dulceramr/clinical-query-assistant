import { expect, test } from 'vitest'
import { FILTERS, filterPatients } from './filters'
import demoResponse from './test/demoResponse.json'

const { patients, summary } = demoResponse
const idsFor = (filterId) => filterPatients(patients, filterId).map((p) => p.patient_id)

test('"All" shows every patient', () => {
  expect(filterPatients(patients, 'all')).toHaveLength(11)
})

test('"Clean" shows only patients without issues', () => {
  expect(idsFor('clean')).toEqual(['P001', 'P003'])
})

test('"Missing data" shows patients with at least one missing field', () => {
  expect(idsFor('missing')).toEqual(['P007'])
})

test('"Needs review" shows patients with warnings', () => {
  expect(idsFor('review')).toEqual(['P005', 'P007', 'P008', 'P009'])
})

test('a patient can appear in several filters', () => {
  expect(idsFor('missing')).toContain('P007')
  expect(idsFor('review')).toContain('P007')
})

test('every filter count matches the summary sent by the API', () => {
  for (const filter of FILTERS) {
    expect(filterPatients(patients, filter.id)).toHaveLength(summary[filter.countKey])
  }
})
