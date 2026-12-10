export default function UploadPanel({ onFile, onDemo, loading, allowUpload = true }) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-white p-5 ring-1 ring-ink/10 sm:flex-row sm:items-end sm:justify-between">
      {allowUpload ? (<div>
        <label htmlFor="csv-upload" className="block text-sm font-medium text-ink">
          Upload a CSV file
        </label>
        <p className="text-xs text-ink-soft">UTF-8, max 1 MB. See the README for the required columns.</p>
        <input
          id="csv-upload"
          type="file"
          accept=".csv,text/csv"
          disabled={loading}
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) onFile(file)
            event.target.value = '' // allows uploading the same file again
          }}
          className="mt-2 block text-sm text-ink-soft file:mr-3 file:rounded-full file:border-0 file:bg-matcha-700 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-butter hover:file:bg-matcha-800"
        />
      </div>) : (
        <p className="text-sm text-ink-soft">
          Load the sample dataset to explore the validation results.
        </p>
      )}
      <button
        type="button"
        onClick={onDemo}
        disabled={loading}
        className="rounded-full bg-matcha-700 px-5 py-2.5 text-sm font-semibold text-butter hover:bg-matcha-800 disabled:opacity-50"
      >
        Try with sample data
      </button>
    </div>
  )
}
