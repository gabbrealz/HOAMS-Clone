import { useState, useEffect, useId, useRef } from "react";
import Field from "#components/ui/field";
import FieldError, { FIELD_ERROR_INPUT_CLASS, fieldErrorProps, hasErrors } from "#components/ui/field-error";
import { useToast } from "#contexts/ToastContext";
import { getClaimableUnits } from "../services/registrations-api.js";
import { isBasicInfoValid } from "../utils.js";
import { formatPhoneInput } from "#utils/phone";

function SearchDropdownField({ label, displayValue, onSelectUnit, options, className = "", placeholder = "", error, isLoading = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const listRef = useRef(null);
  const id = useId();
  const errorId = `${id}-error`;
  const listId = `${id}-listbox`;
  const optionId = (i) => `${id}-option-${i}`;

  const isEmpty = !isLoading && options.length === 0;

  // Filter options based on the block & lot query
  const filteredOptions = options.filter((unit) =>
    (unit.address || "").toLowerCase().includes((displayValue || "").toLowerCase())
  );
  const hasList = isOpen && filteredOptions.length > 0;

  // Keep the keyboard-highlighted option visible inside the scrollable list
  useEffect(() => {
    if (activeIndex < 0) return;
    listRef.current?.children[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const selectUnit = (unit) => {
    onSelectUnit(unit);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e) => {
    const count = filteredOptions.length;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (count === 0) return;
        if (!isOpen) setIsOpen(true);
        setActiveIndex((i) => (i + 1) % count);
        break;
      case "ArrowUp":
        e.preventDefault();
        if (count === 0) return;
        if (!isOpen) setIsOpen(true);
        setActiveIndex((i) => (i <= 0 ? count - 1 : i - 1));
        break;
      case "Enter":
        // Only intercept when an option is highlighted; otherwise let the form submit as usual
        if (hasList && filteredOptions[activeIndex]) {
          e.preventDefault();
          selectUnit(filteredOptions[activeIndex]);
        }
        break;
      case "Escape":
        if (isOpen) {
          e.preventDefault();
          setIsOpen(false);
          setActiveIndex(-1);
        }
        break;
      default: break;
    }
  };

  const labelClass = "mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#1A1A2E]";

  if (isLoading) {
    return (
      <div className={`relative ${className}`} aria-busy="true">
        {label && <span className={labelClass}>{label}</span>}
        <div role="status" aria-label="Loading claimable units" className="h-[46px] w-full animate-pulse rounded-2xl bg-[#2E3192]/10" />
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      {label && <label htmlFor={id} className={labelClass}>{label}</label>}

      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={hasList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={hasList && activeIndex >= 0 ? optionId(activeIndex) : undefined}
        autoComplete="off"
        disabled={isEmpty}
        value={isEmpty ? "" : displayValue}
        placeholder={isEmpty ? "No claimable units available" : placeholder}
        onChange={(e) => {
          onSelectUnit({ id: null, blockAndLot: e.target.value });
          setIsOpen(true);
          setActiveIndex(-1);
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={() => {
          setIsOpen(false);
          setActiveIndex(-1);
        }}
        onKeyDown={handleKeyDown}
        {...fieldErrorProps(errorId, error)}
        className={`w-full rounded-2xl border bg-white px-4 py-3 text-sm text-[#1A1A2E] outline-none transition-all duration-200 placeholder:text-[#1A1A2E]/30 focus:ring-4 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:placeholder:text-[#1A1A2E]/50 ${
          hasErrors(error)
            ? FIELD_ERROR_INPUT_CLASS
            : "border-[#2E3192]/20 focus:border-[#2E3192] focus:ring-[#2E3192]/10"
        }`}
      />

      {hasList && (
        <ul ref={listRef} id={listId} role="listbox"
          className="absolute z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-gray-100 bg-white py-1 shadow-lg shadow-black/5"
        >
          {filteredOptions.map((unit, i) => (
            <li
              key={unit.id}
              id={optionId(i)}
              role="option"
              aria-selected={i === activeIndex}
              onMouseEnter={() => setActiveIndex(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                selectUnit(unit);
              }}
              className={`cursor-pointer px-4 py-2.5 text-sm text-[#1A1A2E] transition-colors ${
                i === activeIndex ? "bg-[#2E3192]/10" : ""
              }`}
            >
              {unit.address}
            </li>
          ))}
        </ul>
      )}

      {/* After the list: the list is absolutely positioned and must stay right under the input. */}
      <FieldError id={errorId} errors={error} />
    </div>
  );
}

export default function BasicInfoStep({ data, setData, errors = {}, onNext, onGoToLogin, onGoToCheckStatus }) {
  const toast = useToast();
  const [units, setUnits] = useState([]);

  useEffect(() => {
    // Set on cleanup so a stale run (StrictMode's first mount, or an unmount
    // mid-request) can't set state or show a duplicate error toast.
    let cancelled = false;

    const fetchData = async () => {
      try {
        const claimableUnits = await getClaimableUnits();
        if (!cancelled && Array.isArray(claimableUnits)) {
          setUnits(claimableUnits);
        }
      } catch (err) {
        if (cancelled) return;
        console.error("Failed to load claimable units:", err);
        toast.error("Couldn't load the available units. Refresh the page to try again.");
      }
    };
    fetchData();

    return () => {
      cancelled = true;
    };
  }, [toast]);

  const handleUnitSelect = (selectedUnit) => {
    setData({
      ...data,
      unitId: selectedUnit.id,
      address: selectedUnit.address,
    });
  };

  const isStepValid = isBasicInfoValid(data);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isStepValid) onNext();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8">
      <div>
        <h2 className="mb-5 text-lg font-bold text-[#1A1A2E]">Personal Info</h2>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 sm:flex-row">
            <Field
              className="min-w-0 flex-1"
              label="First Name"
              value={data.firstName}
              placeholder="e.g. Juan"
              error={errors.firstName}
              onChange={(v) => setData({ ...data, firstName: v })}
            />
            <Field
              className="min-w-0 flex-1"
              label="Last Name"
              value={data.lastName}
              placeholder="e.g. Dela Cruz"
              error={errors.lastName}
              onChange={(v) => setData({ ...data, lastName: v })}
            />
          </div>
          <div className="flex flex-col gap-4 sm:flex-row">
            <Field
              className="w-full sm:w-32"
              label="M.I."
              value={data.middleInitial}
              placeholder="e.g. A."
              error={errors.middleInitial}
              onChange={(v) => setData({ ...data, middleInitial: v })}
            />
            <SearchDropdownField
              className="min-w-0 flex-1"
              label="Street Address"
              displayValue={data.address}
              placeholder="Select your property unit"
              error={errors.unitId}
              onSelectUnit={handleUnitSelect}
              options={units}
            />
          </div>
        </div>
      </div>

      <div className="h-px w-full bg-[#2E3192]/10" />

      <div>
        <h2 className="mb-5 text-lg font-bold text-[#1A1A2E]">Contact Info</h2>
        <div className="flex flex-col gap-4 sm:flex-row">
          <Field
            className="min-w-0 flex-1"
            type="email"
            label="Email Address"
            value={data.email}
            placeholder="name@example.com"
            error={errors.email}
            onChange={(v) => setData({ ...data, email: v })}
          />
          <Field
            className="min-w-0 flex-1"
            type="tel"
            label="Phone Number"
            value={data.phone}
            placeholder="0917 123 4567"
            error={errors.phone}
            onChange={(v) => setData({ ...data, phone: formatPhoneInput(v) })}
          />
        </div>
      </div>

      <div className="mt-2 flex flex-col-reverse items-center justify-between gap-4 sm:flex-row sm:gap-6">
        <div className="flex flex-col items-start gap-1">
          <button
            type="button"
            onClick={onGoToLogin}
            className="text-xs font-medium text-[#1A1A2E]/70 hover:text-[#1A1A2E]"
          >
            Already have an account?{" "}
            <span className="font-bold text-[#2E3192] underline underline-offset-2">
              Login here
            </span>
          </button>

          <button
            type="button"
            onClick={onGoToCheckStatus}
            className="text-xs font-medium text-[#1A1A2E]/70 hover:text-[#1A1A2E]"
          >
            Already registered an account?{" "}
            <span className="font-bold text-[#2E3192] underline underline-offset-2">
              Check status here
            </span>
          </button>
        </div>

        <button
          type="submit"
          disabled={!isStepValid}
          className="w-full rounded-2xl bg-[#2E3192] px-8 py-3.5 text-sm font-bold text-white shadow-lg transition-all duration-200 hover:scale-[1.02] hover:bg-[#1F2266] active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100 sm:w-auto"
        >
          Next Step
        </button>
      </div>
    </form>
  );
}