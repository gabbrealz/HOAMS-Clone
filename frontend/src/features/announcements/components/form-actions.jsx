export default function FormActions({ saving, editing, onCancel, sticky = false }) {
  return (
    <div
      className={
        "flex items-center justify-end gap-3 " +
        (sticky
          ? "sticky bottom-0 -mx-5 border-t border-gray-200 bg-white px-5 py-4 sm:-mx-6 sm:px-6"
          : "")
      }
    >
      <button
        type="button"
        onClick={onCancel}
        disabled={saving}
        className="rounded-full border border-gray-300 px-5 py-2 text-sm font-medium text-[#1A1A2E] transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
      >
        Cancel
      </button>
      <button
        type="submit"
        disabled={saving}
        className="rounded-full bg-indigo-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:opacity-60"
      >
        {saving ? "Saving…" : editing ? "Save changes" : "Publish"}
      </button>
    </div>
  );
}
