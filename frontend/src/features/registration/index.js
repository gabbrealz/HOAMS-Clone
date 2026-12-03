export { default as ApplicationStatus } from "./components/application-status";
export { default as BasicInfoStep } from "./components/basic-info-step";
export { default as IDValidationStep } from "./components/id-validation-step";
export { default as PasswordStep } from "./components/password-step";
export { default as RegisterHeader } from "./components/register-header";
export { default as StepIndicator } from "./components/step-indicator";
export { default as VerificationStep } from "./components/verification-step";

export {
  getClaimableUnits,
  submitApplication,
  checkApplicationStatus,
  listApplications,
  getApplication,
  getApplicationIdImage,
  downloadIdDocument,
  approveApplication,
  rejectApplication,
} from "./services/registrations-api";

export {
  MAX_ID_FILE_BYTES,
  ALLOWED_ID_TYPES,
  ID_FILE_ACCEPT,
  APPLICATION_STATUSES,
  isBasicInfoValid,
  isPasswordValid,
  isIdValid,
  isKnownStatus,
  validateIdFile,
} from "./utils";
