export default function ApprovalCheckbox({ label, checked, mixed = false, disabled, onChange }) {
  return (
    <input type="checkbox" aria-label={label} checked={checked} disabled={disabled} onChange={onChange}
      className="size-4 cursor-pointer rounded border-line accent-brand disabled:cursor-not-allowed"
      ref={(input) => { if (input) input.indeterminate = mixed; }} />
  );
}
