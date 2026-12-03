import { ACCESS_LEVELS, CATEGORIES, PRIORITIES } from "../constants.js";
import { useAnnouncementForm } from "../hooks/use-announcement-form.js";
import { useDiscardGuard } from "../hooks/use-discard-guard.js";
import { capitalize, describedBy, inputCls } from "../utils.js";
import AnnouncementModal from "./announcement-modal";
import DiscardConfirm from "./discard-confirm";
import FormActions from "./form-actions";
import FormField from "./form-field";
import ImagePicker from "./image-picker";

// FORM_STYLE "popup": the create / edit form inside a dialog on top of the page.
// `initial` is the FULL announcement when editing, nothing when creating.
export default function AnnouncementEditorPopup({ initial, onSubmit, onCancel }) {
  const form = useAnnouncementForm({ initial, onSubmit });
  const { values, handleChange, errors, formRef, submit, saving, submitError, editing } = form;
  const accessHint = ACCESS_LEVELS.find((o) => o.value === values.accessLevel)?.hint;

  // Cancel, X and Escape all ask first when there's something to lose.
  const guard = useDiscardGuard({ form, onCancel });

  return (
    <>
      <AnnouncementModal
        title={editing ? "Edit announcement" : "New announcement"}
        onClose={saving ? () => {} : guard.requestCancel}
        closeOnBackdrop={false}
      >
        <form ref={formRef} onSubmit={submit} noValidate>
          <div className="space-y-5 pb-6">
            <FormField id="ann-title" label="Title" error={errors.title}>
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
                placeholder="What is the announcement about?"
                className={inputCls(errors.title)}
              />
            </FormField>

            <FormField
              id="ann-content"
              label="Content"
              error={errors.content}
              hint="Leave a blank line between paragraphs."
            >
              <textarea
                id="ann-content"
                name="content"
                rows={7}
                value={values.content}
                onChange={handleChange}
                aria-required="true"
                aria-invalid={Boolean(errors.content)}
                aria-describedby={describedBy("ann-content", errors.content, true)}
                placeholder="Write the announcement"
                className={inputCls(errors.content) + " leading-relaxed"}
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-3">
              <FormField id="ann-category" label="Category">
                <select
                  id="ann-category"
                  name="category"
                  value={values.category}
                  onChange={handleChange}
                  className={inputCls(false)}
                >
                  {CATEGORIES.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="ann-priority" label="Priority">
                <select
                  id="ann-priority"
                  name="priority"
                  value={values.priority}
                  onChange={handleChange}
                  className={inputCls(false)}
                >
                  {[...PRIORITIES].reverse().map((o) => (
                    <option key={o.value} value={o.value}>
                      {capitalize(o.value)}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField id="ann-accessLevel" label="Who can see it" hint={accessHint}>
                <select
                  id="ann-accessLevel"
                  name="accessLevel"
                  value={values.accessLevel}
                  onChange={handleChange}
                  aria-describedby="ann-accessLevel-hint"
                  className={inputCls(false)}
                >
                  {ACCESS_LEVELS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <ImagePicker form={form} />

            {submitError && (
              <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-800">
                {submitError}
              </p>
            )}
          </div>

          <FormActions
            saving={saving}
            editing={editing}
            onCancel={guard.requestCancel}
            sticky
          />
        </form>
      </AnnouncementModal>

      {/* Sits on top of the form dialog. Rendered beside it, not inside it. */}
      {guard.confirming && (
        <DiscardConfirm
          editing={editing}
          onKeepEditing={guard.keepEditing}
          onDiscard={guard.discard}
        />
      )}
    </>
  );
}