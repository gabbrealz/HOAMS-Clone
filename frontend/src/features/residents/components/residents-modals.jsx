import EditResidentModal from "./edit-resident-modal.jsx";
import ConfirmDeleteModal from "#components/ui/confirm-delete-modal";
import ImageViewerModal from "./image-viewer-modal.jsx";
import RejectRemarkModal from "./reject-remark-modal.jsx";
import ReviewApplicationModal from "./review-application-modal.jsx";

// All overlays of the residents page. `admin` is the object returned by
// useResidentsAdmin().
export default function ResidentsModals({ admin }) {
  const {
    isSubmitting,
    reviewingResident,
    closeReview,
    acceptResident,
    viewingImage,
    setViewingImage,
    showRejectModal,
    rejectRemark,
    rejectErrors,
    changeRejectRemark,
    openRejectModal,
    closeRejectModal,
    rejectResident,
    editingResident,
    setEditingResident,
    editForm,
    handleEditChange,
    saveEdit,
    deletingResident,
    setDeletingResident,
    confirmDelete,
  } = admin;

  return (
    <>
      {/* Review modal */}
      <ReviewApplicationModal
        resident={reviewingResident}
        isSubmitting={isSubmitting}
        onClose={closeReview}
        onViewImage={() => setViewingImage(true)}
        onReject={openRejectModal}
        onAccept={acceptResident}
      />

      {/* Submitted image viewer */}
      <ImageViewerModal
        resident={viewingImage ? reviewingResident : null}
        onClose={() => setViewingImage(false)}
      />

      {/* Reject remark popup */}
      <RejectRemarkModal
        open={showRejectModal}
        resident={reviewingResident}
        remark={rejectRemark}
        errors={rejectErrors}
        isSubmitting={isSubmitting}
        onRemarkChange={changeRejectRemark}
        onClose={closeRejectModal}
        onConfirm={rejectResident}
      />

      {/* Edit modal */}
      <EditResidentModal
        resident={editingResident}
        form={editForm}
        onFieldChange={handleEditChange}
        onSave={saveEdit}
        onClose={() => setEditingResident(null)}
      />

      {/* Delete modal */}
      <ConfirmDeleteModal
        resident={deletingResident}
        description="The resident will be removed from the registered residents list."
        onClose={() => setDeletingResident(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
}
