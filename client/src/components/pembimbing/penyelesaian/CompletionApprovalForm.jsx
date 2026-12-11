import { Field, inputClass, primaryClass } from '../../common/WorkspaceUi.jsx';

export default function CompletionApprovalForm({ label, disabled, onConfirm }) {
  function submit(event) {
    event.preventDefault();
    if (disabled) return;
    const note = new FormData(event.currentTarget).get('note').trim();
    onConfirm(note);
  }

  return <form className="space-y-3" onSubmit={submit}>
    <Field label="Catatan penyelesaian"><textarea name="note" className={inputClass} maxLength={10000} /></Field>
    <button className={primaryClass} disabled={disabled}>{label}</button>
  </form>;
}
