
import { useEffect, useId, useState } from "react";
import { X } from "lucide-react";

import Modal from "#components/ui/modal";
import { listResidents } from "../../residents/services/residents-api";

const INPUT_BASE_CLASS =
  "mt-1 w-full rounded-xl border bg-[#F8F9FC] px-3 py-2.5 text-sm text-[#1A1A2E] outline-none transition focus:ring-2";

const INPUT_OK_CLASS =
  "border-[#D6D8E5] focus:border-[#2E3192] focus:ring-[#2E3192]/10";

const getResidentName = (resident) =>
  [
    resident.firstName,
    resident.middleInitial ? `${resident.middleInitial}.` : "",
    resident.lastName,
  ]
    .filter(Boolean)
    .join(" ");

export default function EditPropertyModal({
  property,
  onSave,
  onClose,
  isSubmitting,
}) {
  const uid = useId();

  const [residents, setResidents] = useState([]);
  const [ownerId, setOwnerId] = useState("");
  const [occupancyStatus, setOccupancyStatus] = useState("");
  const [isLoadingResidents, setIsLoadingResidents] = useState(true);
  const [optionsError, setOptionsError] = useState("");
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    let isMounted = true;

    const loadResidents = async () => {
      setIsLoadingResidents(true);
      setOptionsError("");

      try {
        const data = await listResidents();

        if (isMounted) {
          setResidents(data);
        }
      } catch (error) {
        console.error("Failed to load residents:", error);

        if (isMounted) {
          setOptionsError(
            "Unable to load residents. Please close and reopen the form."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoadingResidents(false);
        }
      }
    };

    loadResidents();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    setOwnerId(property?.ownerId ? String(property.ownerId) : "");
    setOccupancyStatus(
      String(
        property?.occupancyStatus || property?.occupancyStatusLabel || ""
      ).toLowerCase()
    );
  }, [property]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaveError("");

    const success = await onSave({
      ownerId: ownerId || null,
      occupancyStatus,
    });

    if (success) {
      onClose();
    } else {
      setSaveError("Unable to save property. Please check the information and try again.");
    }
  };

  const isFormDisabled = isSubmitting || isLoadingResidents;

  return (
    <Modal
      open={Boolean(property)}
      label="Edit property"
      onClose={onClose}
      className="max-w-lg p-6"
    >
      {property && (
        <>
          {/* HEADER */}
          <div className="mb-5 flex items-start justify-between">
            <div>
              <h3 className="text-lg font-bold text-[#1A1A2E]">
                Edit Property
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                Update the property's owner and occupancy status.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 gap-4">
              {/* PROPERTY ADDRESS */}
              <div>
                <label
                  htmlFor={`${uid}-address`}
                  className="text-[10px] font-semibold uppercase tracking-wide text-gray-400"
                >
                  Property Address
                </label>

                <input
                  id={`${uid}-address`}
                  type="text"
                  value={property.address || ""}
                  disabled
                  className={`${INPUT_BASE_CLASS} cursor-not-allowed border-gray-200 bg-gray-100 text-gray-500`}
                />

                <p className="mt-1 text-[10px] text-gray-400">
                  The property address cannot be edited here.
                </p>
              </div>

              {/* OWNER */}
              <div>
                <label
                  htmlFor={`${uid}-owner`}
                  className="text-[10px] font-semibold uppercase tracking-wide text-gray-400"
                >
                  Owner
                </label>

                <select
                  id={`${uid}-owner`}
                  value={ownerId}
                  onChange={(e) => setOwnerId(e.target.value)}
                  disabled={isFormDisabled}
                  className={`${INPUT_BASE_CLASS} ${INPUT_OK_CLASS}`}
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
                <label
                  htmlFor={`${uid}-occupancy`}
                  className="text-[10px] font-semibold uppercase tracking-wide text-gray-400"
                >
                  Occupancy Status
                </label>

                <select
                  id={`${uid}-occupancy`}
                  value={occupancyStatus}
                  onChange={(e) => setOccupancyStatus(e.target.value)}
                  disabled={isSubmitting}
                  required
                  className={`${INPUT_BASE_CLASS} ${INPUT_OK_CLASS}`}
                >
                  <option value="">Select occupancy status</option>
                  <option value="occupied">Occupied</option>
                  <option value="vacant">Vacant</option>
                </select>
              </div>
            </div>

            {optionsError && (
              <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-xs text-red-600">
                {optionsError}
              </p>
            )}

            {saveError && (
              <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-xs text-red-600">
                {saveError}
              </p>
            )}

            {/* ACTIONS */}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="rounded-full bg-[#F1F2F6] px-5 py-2.5 text-xs font-medium text-gray-600 transition hover:bg-gray-200 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  isFormDisabled ||
                  Boolean(optionsError) ||
                  !occupancyStatus
                }
                className="rounded-full bg-[#2E3192] px-5 py-2.5 text-xs font-medium text-white transition hover:bg-[#242675] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </>
      )}
    </Modal>
  );
}
