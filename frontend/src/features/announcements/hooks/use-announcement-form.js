import { useEffect, useMemo, useRef, useState } from "react";
import { IMAGE_TYPES, MAX_IMAGES, MAX_IMAGE_BYTES } from "../constants.js";

// State + validation for the create / edit form. onSubmit receives exactly what
// createAnnouncement / updateAnnouncement expect:
//   { title, content, category, priority, accessLevel, images: File[], existingRemoved? }
// `initial` is the FULL announcement (from getAnnouncement), not a list summary.
const EMPTY_VALUES = {
  title: "",
  content: "",
  category: "info",
  priority: "medium",
  accessLevel: "community",
};

export function useAnnouncementForm({ initial, onSubmit }) {
  const editing = Boolean(initial);
  const [values, setValues] = useState(() =>
    initial
      ? {
          title: initial.title,
          content: initial.content,
          category: initial.category,
          priority: initial.priority,
          accessLevel: initial.accessLevel || "community",
        }
      : EMPTY_VALUES
  );
  const [files, setFiles] = useState([]); // newly chosen images
  const [removed, setRemoved] = useState([]); // positions of current images taken out
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);

  // Current images that are still kept, with their position in the original list.
  const existingItems = editing
    ? initial.imageUrls.map((src, i) => ({ src, i })).filter((x) => !removed.includes(x.i))
    : [];
  const existing = existingItems.map((x) => x.src);

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((er) => ({ ...er, [name]: undefined }));
  };

  const addFiles = (list) => {
    const problems = [];
    const accepted = [];
    for (const f of Array.from(list)) {
      if (!IMAGE_TYPES.includes(f.type)) problems.push(`${f.name} isn't a JPG or PNG.`);
      else if (f.size > MAX_IMAGE_BYTES) problems.push(`${f.name} is over 5 MB.`);
      else accepted.push(f);
    }
    const room = Math.max(MAX_IMAGES - existing.length - files.length, 0);
    if (accepted.length > room) {
      problems.push(`An announcement can have ${MAX_IMAGES} images at most.`);
    }
    setFiles((prev) => [...prev, ...accepted.slice(0, room)]);
    setErrors((er) => ({ ...er, images: problems.join(" ") || undefined }));
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setErrors((er) => ({ ...er, images: undefined }));
  };

  const removeExisting = (i) => {
    setRemoved((prev) => [...prev, i]);
    setErrors((er) => ({ ...er, images: undefined }));
  };
  const restoreExisting = () => setRemoved([]);

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const next = {};
    if (!values.title.trim()) next.title = "Add a title.";
    if (!values.content.trim()) next.content = "Add the announcement text.";
    if (existing.length + files.length > MAX_IMAGES) {
      next.images = `An announcement can have ${MAX_IMAGES} images at most.`;
    }
    setErrors(next);
    const firstInvalid = Object.keys(next)[0];
    if (firstInvalid) {
      formRef.current?.querySelector(`[name="${firstInvalid}"]`)?.focus();
      return;
    }

    setSaving(true);
    setSubmitError("");
    try {
      // The API removes images by their original index (existingRemoved), so kept
      // images don't need to be downloaded and uploaded again.
      await onSubmit({
        title: values.title.trim(),
        content: values.content.trim(),
        category: values.category,
        priority: values.priority,
        accessLevel: values.accessLevel,
        images: files,
        ...(editing && removed.length > 0 ? { existingRemoved: removed } : {}),
      });
    } catch {
      setSubmitError("We couldn't save the announcement. Please try again.");
      setSaving(false);
    }
  };

  return {
    editing,
    values,
    handleChange,
    files,
    previews,
    existing,
    existingItems,
    removed,
    removeExisting,
    restoreExisting,
    addFiles,
    removeFile,
    errors,
    submitError,
    saving,
    submit,
    formRef,
  };
}
