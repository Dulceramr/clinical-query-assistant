import { useState } from 'react'
import { fetchDefaultRanges } from '../api'
import {
  RANGE_KEYS, RANGE_KEY_LABELS, formToPayload, isSameAsDefaults, payloadToForm, rangesToForm,
  validateRangeRow,
} from '../ranges'

export default function RangesEditor({ applied, onApply, disabled }) {
  const [open, setOpen] = useState(false)
  const [defaults, setDefaults] = useState(null)
  const [form, setForm] = useState(null)
  const [loadError, setLoadError] = useState(null)

  async function toggle() {
    const nextOpen = !open
    setOpen(nextOpen)
    if (nextOpen && !defaults) {
      try {
        const loaded = await fetchDefaultRanges()
        setDefaults(loaded)
        setForm(applied ? { ...rangesToForm(loaded), ...payloadToForm(applied) } : rangesToForm(loaded))
      } catch (err) {
        setLoadError(err.message)
      }
    }
  }

  function change(field, key, value) {
    setForm((current) => ({ ...current, [field]: { ...current[field], [key]: value } }))
  }

  const errors = form ? Object.fromEntries(defaults.map((r) => [r.field, validateRangeRow(form[r.field])])) : {}
  const hasErrors = Object.values(errors).some(Boolean)

  function apply() {
    onApply(isSameAsDefaults(form, defaults) ? null : formToPayload(form))
  }

  function reset() {
    setForm(rangesToForm(defaults))
    onApply(null)
  }

  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="text-sm font-medium text-sky-700 hover:underline"
      >
        {open ? '▾' : '▸'} Customize ranges{applied ? ' (custom)' : ''}
      </button>

      {open && (
        <section aria-labelledby="ranges-heading" className="mt-3 rounded-xl bg-white p-5 ring-1 ring-slate-200">
          <h2 id="ranges-heading" className="text-lg font-semibold text-slate-900">Validation ranges</h2>
          <p className="text-sm text-slate-600">
            Use the ranges defined in your study protocol. Values outside the normal range are flagged
            for review; values outside the critical limits must be queried.
          </p>

          {applied && (
            <p className="mt-2 text-xs text-violet-700">
              Custom ranges are saved in this browser. Reset to defaults to remove them.
            </p>
          )}

          {loadError && <p role="alert" className="mt-3 text-sm text-rose-700">{loadError}</p>}
          {!form && !loadError && <p className="mt-3 text-sm text-slate-500">Loading…</p>}

          {form && (
            <>
              {/* Phones: one card per vital sign with a 2x2 grid of inputs. Wider screens: a table-like grid. */}
              <div aria-hidden="true" className={`${GRID} mt-4 hidden text-xs font-semibold uppercase tracking-wide text-slate-500 sm:grid`}>
                <span>Vital sign</span>
                {RANGE_KEYS.map((k) => <span key={k}>{RANGE_KEY_LABELS[k]}</span>)}
              </div>
              <div className="mt-2">
                {defaults.map((vital) => (
                  <FieldRow
                    key={vital.field}
                    vital={vital}
                    values={form[vital.field]}
                    error={errors[vital.field]}
                    onChange={(key, value) => change(vital.field, key, value)}
                  />
                ))}
              </div>

              <div className="mt-4 flex gap-3">
                <button
                  type="button"
                  onClick={apply}
                  disabled={hasErrors || disabled}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-40"
                >
                  Apply
                </button>
                <button
                  type="button"
                  onClick={reset}
                  disabled={disabled}
                  className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100 disabled:opacity-40"
                >
                  Reset to defaults
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  )
}

const GRID = 'sm:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))] sm:gap-3'

function FieldRow({ vital, values, error, onChange }) {
  return (
    <div role="group" aria-label={vital.label} className={`${GRID} border-t border-slate-100 py-3 sm:grid sm:items-center`}>
      <p className="font-medium text-slate-900">
        {vital.label} <span className="font-normal text-slate-500">({vital.unit})</span>
      </p>
      <div className="mt-2 grid grid-cols-2 gap-3 sm:contents">
        {RANGE_KEYS.map((key) => (
          <label key={key} className="block">
            <span className="text-xs capitalize text-slate-500 sm:sr-only">{RANGE_KEY_LABELS[key]}</span>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              value={values[key]}
              onChange={(event) => onChange(key, event.target.value)}
              aria-label={`${vital.label} ${RANGE_KEY_LABELS[key]}`}
              aria-invalid={Boolean(error)}
              className={`mt-1 w-full rounded-md px-2 py-1.5 ring-1 sm:mt-0 ${error ? 'ring-rose-400' : 'ring-slate-300'}`}
            />
          </label>
        ))}
      </div>
      {error && <p className="mt-2 text-xs text-rose-700 sm:col-span-5 sm:mt-0">{error}</p>}
    </div>
  )
}
