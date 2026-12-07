export default function UploadPanel({ onFile, onDemo, loading, allowUpload = true }) {
  return (
    <div className="flex flex-col gap-4 rounded-xl bg-white p-5 ring-1 ring-slate-200 sm:flex-row sm:items-end sm:justify-between">
      {allowUpload ? (<div>
        <label htmlFor="csv-upload" className="block text-sm font-medium text-slate-900">
          Upload a CSV file
        </label>
        <p className="text-xs text-slate-500">UTF-8, max 1 MB. See the README for the required columns.</p>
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
          className="mt-2 block text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-slate-700"
        />
      </div>) : (
        <p className="text-sm text-slate-600">
          Load the sample dataset to explore the validation results.
        </p>
      )}
      <button
        type="button"
        onClick={onDemo}
        disabled={loading}
        className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
      >
        Try with sample data
      </button>
    </div>
  )
}
