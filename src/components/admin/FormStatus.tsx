// Inline "Saved" / error message shown next to a form's submit button.
// Error and saved are mutually exclusive (an action returns an error OR
// sets saved), so at most one renders.
export function FormStatus({
  saved,
  error,
}: {
  saved?: boolean;
  error?: string;
}) {
  return (
    <span role="status" aria-live="polite" aria-atomic="true" className={error ? "admin-form-msg admin-form-msg--error" : "admin-form-msg admin-form-msg--saved"}>
      {error ?? (saved ? "Saved" : "")}
    </span>
  );
}
