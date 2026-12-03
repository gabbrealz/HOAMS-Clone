
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

import Field from "#components/ui/field";
import { listResidents } from "../../residents/services/residents-api";
import { listStreets } from "../services/properties-api";

const EMPTY_FORM = {
  houseNumber: "",
  streetId: "",
  ownerId: "",
  occupancyStatus: "",
};

const SELECT_CLASS =
  "w-full rounded-2xl border border-[#2E3192]/20 bg-white px-4 py-3 text-sm text-[#1A1A2E] outline-none transition-all duration-200 focus:border-[#2E3192] focus:ring-4 focus:ring-[#2E3192]/10";

const getResidentName = (resident) =>
  [
    resident.firstName,
    resident.middleInitial ? `${resident.middleInitial}.` : "",
    resident.lastName,
  ]
    .filter(Boolean)
    .join(" ");

const formatOccupancyStatus = (status) => {
  const value = String(status || "").toLowerCase();

  if (value === "occupied") return "Occupied";
  if (value === "vacant") return "Vacant";

  return "";
};

export default function PropertyFormModal({
  property,
  onClose,
  onSave,
  isSubmitting,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [streets, setStreets] = useState([]);
  const [residents, setResidents] = useState([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState("");

  useEffect(() => {
    let isMounted = true;

    const loadOptions = async () => {
      setIsLoadingOptions(true);
      setOptionsError("");

      try {
        const [streetData, residentData] = await Promise.all([
          listStreets(),
          listResidents(),
        ]);

        if (!isMounted) return;

        setStreets(streetData);
        setResidents(residentData);
      } catch (error) {
        console.error("Failed to load property form options:", error);

        if (isMounted) {
          setOptionsError(
            "Unable to load streets or residents. Please close and reopen the form."
          );
        }
      } finally {
        if (isMounted) setIsLoadingOptions(false);
      }
    };

    loadOptions();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (property) {
      setForm({
        ...EMPTY_FORM,
        ownerId: property.ownerId ? String(property.ownerId) : "",
        occupancyStatus: formatOccupancyStatus(
          property.occupancyStatusLabel || property.occupancyStatus
        ),
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [property]);

  const handleChange = (name, value) => {
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const values = property
      ? {
          ownerId: form.ownerId || null,
          occupancyStatus: form.occupancyStatus,
        }
      : {
          houseNumber: form.houseNumber.trim(),
          streetId: form.streetId,
          ownerId: form.ownerId || null,
          occupancyStatus: form.occupancyStatus,
        };

    const success = await onSave(values);

    if (success) onClose();
  };

  const isFormDisabled = isSubmitting || isLoadingOptions;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
        <motion.div
          initial={{ opacity: 0, y: 15, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 15, scale: 0.98 }}
          transition={{ duration: 0.2 }}
          className="my-auto w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl"
        >
          {/* HEADER */}
          <div className="mb-6 flex items-start justify-between">
            <div>
              <h2 className="text-lg font-bold text-[#1A1A2E]">
                {property ? "Edit Property" : "Add Property"}
              </h2>

              <p className="mt-1 text-xs text-gray-400">
                {property
                  ? "Update the property's owner and occupancy status."
                  : "Enter the details of the new property."}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {optionsError && (
              <p className="rounded-xl bg-red-50 px-4 py-3 text-xs text-red-600">
                {optionsError}
              </p>
            )}

            {property ? (
              /* EDIT MODE: Address is read-only because the API does not
                 return houseNumber and streetId separately. */
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#1A1A2E]">
                  Property Address
                </label>

                <input
                  value={property.address || ""}
                  disabled
                  className="w-full cursor-not-allowed rounded-2xl border border-gray-200 bg-gray-100 px-4 py-3 text-sm text-gray-500"
                />
              </div>
            ) : (
              <>
                {/* HOUSE NUMBER */}
                <Field
                  label="House Number"
                  value={form.houseNumber}
                  onChange={(value) => handleChange("houseNumber", value)}
                  placeholder="Enter house number"
                  disabled={isFormDisabled}
                  required
                />

                {/* STREET NAME */}
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#1A1A2E]">
                    Street Name
                  </label>

                  <select
                    value={form.streetId}
                    onChange={(e) => handleChange("streetId", e.target.value)}
                    disabled={isFormDisabled}
                    required
                    className={SELECT_CLASS}
                  >
                    <option value="">
                      {isLoadingOptions
                        ? "Loading streets..."
                        : "Select a street"}
                    </option>

                    {streets.map((street) => (
                      <option key={street.id} value={street.id}>
                        {street.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* OWNER */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#1A1A2E]">
                Owner <span className="font-normal normal-case text-gray-400">(Optional)</span>
              </label>

              <select
                value={form.ownerId}
                onChange={(e) => handleChange("ownerId", e.target.value)}
                disabled={isFormDisabled}
                className={SELECT_CLASS}
              >
                <option value="">Unassigned</option>

                {residents.map((resident) => (
                  <option key={resident.id} value={resident.id}>
                    {getResidentName(resident)}
                    {resident.email ? ` (${resident.email})` : ""}
                  </option>
                ))}
              </select>

              <p className="mt-1 text-[10px] text-gray-400">
                Select a resident or leave this field unassigned.
              </p>
            </div>

            {/* OCCUPANCY STATUS */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#1A1A2E]">
                Occupancy Status
              </label>

              <select
                value={form.occupancyStatus}
                onChange={(e) =>
                  handleChange("occupancyStatus", e.target.value)
                }
                disabled={isFormDisabled}
                required
                className={SELECT_CLASS}
              >
                <option value="">Select occupancy status</option>
                <option value="occupied">Occupied</option>
                <option value="vacant">Vacant</option>
              </select>
            </div>

            {/* ACTIONS */}
            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="rounded-2xl bg-gray-100 px-5 py-3 text-xs font-semibold text-gray-600 transition hover:bg-gray-200 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isFormDisabled || Boolean(optionsError)}
                className="rounded-2xl bg-[#2E3192] px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#242675] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting
                  ? "Saving..."
                  : property
                    ? "Save Changes"
                    : "Add Property"}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
