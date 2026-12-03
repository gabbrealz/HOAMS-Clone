import { useState, useEffect } from "react";
import FieldError from "#components/ui/field-error";
import { ID_FILE_ACCEPT, isIdValid, validateIdFile } from "../utils.js";

export default function IDValidationStep({ data, setData, errors = {}, onNext, onBack }) {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!data.idFile) return;
    const url = URL.createObjectURL(data.idFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [data.idFile]);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const problem = validateIdFile(file);
    setError(problem);
    if (!problem) setData({ ...data, idFile: file });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isIdValid(data)) onNext();
  };
  
  return (
    <form onSubmit={handleSubmit} className="mx-auto flex max-w-xl flex-col items-center text-center">
      <h2 className="text-xl font-bold text-[#1A1A2E]">ID Verification</h2>
      <p className="mt-2 text-sm text-[#1A1A2E]/60">
        Upload a clear photo of a valid government ID.
      </p>

      <label className="mt-8 w-full cursor-pointer">
        <span className="inline-block w-full rounded-2xl border border-[#2E3192]/20 bg-gray-50 px-8 py-3.5 text-sm font-bold text-[#1A1A2E] transition-colors duration-200 hover:bg-gray-100">
          Choose Image
        </span>
        <input
          type="file"
          accept={ID_FILE_ACCEPT}
          className="hidden"
          aria-describedby="id-file-error"
          onChange={handleFile}
        />
      </label>

      <FieldError id="id-file-error" errors={[error, ...(errors.idFile ?? [])]} className="mt-3" />

      <div className="mt-4 flex aspect-[16/9] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#2E3192]/10 bg-gray-50">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="ID preview"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="px-4 text-xs font-medium text-gray-400">
            No file attached yet
          </span>
        )}
      </div>

      <div className="mt-10 flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-0">
        <button
          type="button"
          onClick={onBack}
          className="w-full rounded-2xl border border-gray-200 bg-white px-8 py-3.5 text-sm font-bold text-gray-500 transition-colors hover:bg-gray-50 sm:w-auto"
        >
          Back
        </button>

        <button
          type="submit"
          disabled={!isIdValid(data)}
          className="w-full rounded-2xl bg-[#2E3192] px-8 py-3.5 text-sm font-bold text-white shadow-lg transition-all duration-200 hover:scale-[1.02] hover:bg-[#1F2266] active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100 sm:w-auto"
        >
          Submit Application
        </button>
      </div>
    </form>
  );
}
