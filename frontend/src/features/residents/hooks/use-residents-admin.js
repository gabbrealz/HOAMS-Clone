import { useState, useEffect, useMemo } from "react";
import { listResidents } from "../services/residents-api.js";
import {
  listApplications,
  approveApplication,
  rejectApplication,
} from "#features/registration";
import { useToast } from "#contexts/ToastContext";
import { formatPhoneInput } from "#utils/phone";
import { getNormalizedDate } from "#utils/date";
import { getFullName } from "#utils/person";
import { useFormErrors } from "#hooks/use-form-errors";
import { usePagination } from "#hooks/use-pagination";
import { useRowSelection } from "#hooks/use-row-selection";

const matchesSearch = (resident, q) => [getFullName(resident), resident.unit?.blockAndLot].some((v) => v?.toLowerCase().includes(q));

const REJECT_FIELDS = ["reason"];

export function useResidentsAdmin() {
  const toast = useToast();
  const [residents, setResidents] = useState([]);
  const [pendingResidents, setPendingResidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [search, setSearch] = useState("");

  const [activeTab, setActiveTab] = useState("residents");
  const [reviewingResident, setReviewingResident] = useState(null);
  const [viewingImage, setViewingImage] = useState(false);

  const [editingResident, setEditingResident] = useState(null);
  const [deletingResident, setDeletingResident] = useState(null);

  // Reject remark popup
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectRemark, setRejectRemark] = useState("");
  const {
    errors: rejectFieldErrors,
    setFieldErrors: setRejectFieldErrors,
    clearErrors: clearRejectErrors,
    handleError: handleRejectError,
  } = useFormErrors(REJECT_FIELDS);

  useEffect(() => {
    let ignore = false;

    async function fetchData() {
      setLoading(true);
      setError("");

      const [residentsRes, applicationsRes] = await Promise.allSettled([
        listResidents(),
        listApplications("pending"),
      ]);
      if (ignore) return;

      if (residentsRes.status === "fulfilled") setResidents(residentsRes.value);
      if (applicationsRes.status === "fulfilled")
        setPendingResidents(applicationsRes.value);

      const failed = [
        ["residents", residentsRes],
        ["pending applications", applicationsRes],
      ].filter(([, r]) => r.status === "rejected");
      failed.forEach(([name, r]) => {
        console.error(`Failed to load ${name}:`, r.reason);
        toast.error(r.reason, { fallback: `Couldn't load ${name}.` });
      });
      if (failed.length)
        setError(`Failed to load ${failed.map(([n]) => n).join(" and ")}.`);

      setLoading(false);
    }

    fetchData();
    return () => {
      ignore = true;
    };
  }, [toast]);

  const [editForm, setEditForm] = useState({
    firstName: "",
    middleInitial: "",
    lastName: "",
    email: "",
    blockAndLot: "",
    address: "",
    registered: "",
    phone: "",
  });

  const source = activeTab === "pending" ? pendingResidents : residents;
  const currentData = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? source.filter((r) => matchesSearch(r, q)) : source;
  }, [source, search]);
  const { page, setPage, totalPages, paginatedData } = usePagination(currentData);
  const { selected, setSelected, allSelected, toggleAll, toggleOne } = useRowSelection(paginatedData);

  const refreshResidents = async () => {
    try {
      setResidents(await listResidents());
    } catch (err) {
      console.error("Failed to refresh residents:", err);
      const message = "Application approved, but the residents list could not be refreshed.";
      setError(message);
      toast.error(message);
    }
  };

  const acceptResident = async () => {
    if (!reviewingResident) return;

    setIsSubmitting(true);
    try {
      await approveApplication(reviewingResident.id);
      await refreshResidents();

      setPendingResidents((prev) =>
        prev.filter((resident) => resident.id !== reviewingResident.id)
      );

      setSelected((prev) => prev.filter((id) => id !== reviewingResident.id));

      setReviewingResident(null);
      setViewingImage(false);
    } catch (error) {
      console.error("Failed to approve application:", error);
      toast.error(error, { fallback: "Couldn't approve the application. Try again." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openRejectModal = () => {
    setRejectRemark("");
    clearRejectErrors();
    setShowRejectModal(true);
  };

  const closeRejectModal = () => {
    setShowRejectModal(false);
    setRejectRemark("");
    clearRejectErrors();
  };

  const rejectResident = async () => {
    if (!reviewingResident) return;

    const remark = rejectRemark.trim();

    if (!remark) {
      setRejectFieldErrors({ reason: ["Enter a reason for rejecting this application."] });
      return;
    }

    setIsSubmitting(true);
    try {
      await rejectApplication(reviewingResident.id, remark);

      setPendingResidents((prev) =>
        prev.filter((resident) => resident.id !== reviewingResident.id)
      );

      setSelected((prev) => prev.filter((id) => id !== reviewingResident.id));

      closeRejectModal();
      setReviewingResident(null);
      setViewingImage(false);
    } catch (error) {
      console.error("Failed to reject application:", error);
      handleRejectError(error, { fallback: "Couldn't reject the application. Try again." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTabChange = (tab) => {
    if (tab === activeTab) return;

    setActiveTab(tab);
    setSelected([]);
    setPage(1);
  };

  const openEdit = (resident) => {
    setEditingResident(resident);

    setEditForm({
      firstName: resident.firstName,
      middleInitial: resident.middleInitial,
      lastName: resident.lastName,
      email: resident.email,
      blockAndLot: resident.unit?.blockAndLot || "",
      address: resident.unit?.address || "",
      registered: getNormalizedDate(resident.createdAt),
      phone: resident.phone,
    });
  };

  const handleEditChange = (field, value) => {
    setEditForm((prev) => ({
      ...prev,
      [field]: field === "phone" ? formatPhoneInput(value) : value,
    }));
  };

  // TODO: API - edit is local-only; lost on reload. The API has no resident
  // update endpoint, and a Resident id is not a User id, so PATCH
  // /users/{id}/edit/ can't be used from here yet.
  const saveEdit = () => {
    if (!editingResident) return;
    const {
      firstName,
      middleInitial,
      lastName,
      email,
      phone,
      blockAndLot,
      address,
    } = editForm;

    setResidents((prev) =>
      prev.map((resident) =>
        resident.id === editingResident.id
          ? {
              ...resident,
              firstName,
              middleInitial,
              lastName,
              email,
              phone,
              unit: { ...resident.unit, blockAndLot, address },
            }
          : resident
      )
    );

    setEditingResident(null);
  };

  // TODO: API — delete is local-only; row returns on reload (no resident delete endpoint).
  const confirmDelete = () => {
    if (!deletingResident) return;

    setResidents((prev) =>
      prev.filter((resident) => resident.id !== deletingResident.id)
    );

    setSelected((prev) => prev.filter((id) => id !== deletingResident.id));

    setDeletingResident(null);
  };

  const handleSearchChange = (value) => {
    setSearch(value);
    setSelected([]);
    setPage(1);
  };

  // Shared by the table's Review button and the review modal's close/cancel.
  const openReview = (resident) => {
    setReviewingResident(resident);
    setViewingImage(false);
  };

  const closeReview = () => {
    setReviewingResident(null);
    setViewingImage(false);
  };

  const changeRejectRemark = (value) => {
    setRejectRemark(value);
    clearRejectErrors();
  };

  return {
    // data
    pendingResidents,
    currentData,
    loading,
    error,
    isSubmitting,
    search,
    handleSearchChange,
    // tabs / pagination / selection
    activeTab,
    handleTabChange,
    page,
    setPage,
    totalPages,
    paginatedData,
    selected,
    allSelected,
    toggleAll,
    toggleOne,
    // review / reject
    reviewingResident,
    openReview,
    closeReview,
    acceptResident,
    viewingImage,
    setViewingImage,
    showRejectModal,
    rejectRemark,
    rejectErrors: rejectFieldErrors.reason,
    changeRejectRemark,
    openRejectModal,
    closeRejectModal,
    rejectResident,
    // edit / delete
    editingResident,
    setEditingResident,
    editForm,
    openEdit,
    handleEditChange,
    saveEdit,
    deletingResident,
    setDeletingResident,
    confirmDelete,
  };
}
