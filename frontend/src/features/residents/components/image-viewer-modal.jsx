import { X } from "lucide-react";
import Modal from "#components/ui/modal";
import { getApplicationIdImage } from "#features/registration";
import { useToast } from "#contexts/ToastContext";
import { getFullName } from "#utils/person";

export default function ImageViewerModal({ resident, onClose }) {
  const toast = useToast();

  return (
    <Modal
      open={Boolean(resident)}
      dark
      label="Submitted document"
      onClose={onClose}
      backdropClassName="z-[60] bg-black/70"
      className="relative flex max-h-[90vh] min-h-[300px] min-w-[300px] max-w-4xl items-center justify-center p-3"
    >
      {resident && (
        <>
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
          >
            <X size={18} />
          </button>

          <img
            src={getApplicationIdImage(resident.id)}
            crossOrigin="use-credentials"
            onError={() => toast.error("Couldn't load the ID document. Close this window and try again.")}
            alt={`Submitted document of ${getFullName(resident)}`}
            className="max-h-[82vh] max-w-full rounded-2xl object-contain"
          />
        </>
      )}
    </Modal>
  );
}
