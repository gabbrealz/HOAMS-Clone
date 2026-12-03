import { ACCESS_LEVELS, CATEGORIES, PRIORITIES } from "../constants.js";
import { useAnnouncementForm } from "../hooks/use-announcement-form.js";
import { capitalize, describedBy, inputCls } from "../utils.js";
import BackButton from "./back-button";
import FormActions from "./form-actions";
import ImagePicker from "./image-picker";

const pill =
  "rounded-full border border-gray-300 bg-white px-3 py-1 text-xs text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500";

// FORM_STYLE "page": laid out like the reading view (banner, centered title, meta line,
// body), but with inputs. Replaces the list or the announcement while it is open.
// `initial` is the FULL announcement when editing, nothing when creating.
export default function AnnouncementEditorPage({ initial, onSubmit, onCancel }) {
  const form = useAnnouncementForm({ initial, onSubmit });
  const { values, handleChange, errors, formRef, submit, saving, submitError, editing } = form;
  const accessHint = ACCESS_LEVELS.find((o) => o.value === values.accessLevel)?.hint;

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      noValidate
      className="announce-enter-next"
      onKeyDown={(e) => e.key === "Escape" && !saving && onCancel()}
    >
      <div className="flex items-center justify-between gap-3">
        <BackButton onClick={onCancel} disabled={saving} label="Cancel and go back" />
        <p className="text-xs text-gray-500">
          {editing ? "Editing announcement" : "New announcement"}
        </p>
      </div>

      {/* Banner */}
      <div className="mt-5">
        <ImagePicker form={form} variant="banner" />
      </div>

      {/* Title + meta */}
      <div className="mt-6 text-center">
        <label htmlFor="ann-title" className="sr-only">
          Title
        </label>
        <input
          id="ann-title"
          name="title"
          type="text"
          value={values.title}
          onChange={handleChange}
          data-autofocus
          aria-required="true"
          aria-invalid={Boolean(errors.title)}
          aria-describedby={describedBy("ann-title", errors.title)}
          placeholder="Announcement title"
          className={
            "mx-auto block w-full max-w-2xl border-0 border-b-2 bg-transparent px-2 py-1 text-center text-2xl font-bold text-[#1A1A2E] placeholder:text-gray-400 focus:outline-none " +
            (errors.title ? "border-rose-400" : "border-gray-200 focus:border-indigo-500")
          }
        />
        {errors.title && (
          <p id="ann-title-error" role="alert" className="mt-1 text-xs text-rose-700">
            {errors.title}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <label htmlFor="ann-category" className="sr-only">
            Category
          </label>
          <select
            id="ann-category"
            name="category"
            value={values.category}
            onChange={handleChange}
            className={pill}
          >
            {CATEGORIES.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <span className="h-4 w-px bg-gray-400" aria-hidden="true" />

          <label htmlFor="ann-priority" className="sr-only">
            Priority
          </label>
          <select
            id="ann-priority"
            name="priority"
            value={values.priority}
            onChange={handleChange}
            className={pill}
          >
            {[...PRIORITIES].reverse().map((o) => (
              <option key={o.value} value={o.value}>
                {capitalize(o.value)} priority
              </option>
            ))}
          </select>

          <span className="h-4 w-px bg-gray-400" aria-hidden="true" />

          <label htmlFor="ann-accessLevel" className="sr-only">
            Who can see it
          </label>
          <select
            id="ann-accessLevel"
            name="accessLevel"
            value={values.accessLevel}
            onChange={handleChange}
            aria-describedby="ann-accessLevel-hint"
            className={pill}
          >
            {ACCESS_LEVELS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <p id="ann-accessLevel-hint" className="mt-2 text-xs text-gray-500">
          {accessHint}
        </p>
      </div>

      {/* Body */}
      <div className="mx-auto mt-8 max-w-3xl">
        <label htmlFor="ann-content" className="sr-only">
          Content
        </label>
        <textarea
          id="ann-content"
          name="content"
          rows={12}
          value={values.content}
          onChange={handleChange}
          aria-required="true"
          aria-invalid={Boolean(errors.content)}
          aria-describedby={errors.content ? "ann-content-error" : undefined}
          placeholder="Write the announcement. Leave a blank line between paragraphs."
          className={inputCls(errors.content) + " rounded-2xl p-4 leading-relaxed text-gray-700"}
        />
        {errors.content && (
          <p id="ann-content-error" role="alert" className="mt-1 text-xs text-rose-700">
            {errors.content}
          </p>
        )}
      </div>

      {submitError && (
        <p
          role="alert"
          className="mx-auto mt-4 max-w-3xl rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-800"
        >
          {submitError}
        </p>
      )}

      <div className="mx-auto mt-8 max-w-3xl">
        <FormActions saving={saving} editing={editing} onCancel={onCancel} />
      </div>
    </form>
  );
}
