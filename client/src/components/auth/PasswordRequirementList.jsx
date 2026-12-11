import { IconCheck } from '../common/Icons.jsx';

export default function PasswordRequirementList({ requirements, id }) {
  return (
    <ul id={id} className="space-y-1.5 text-xs font-medium" aria-label="Syarat kata sandi">
      {requirements.map(({ key, label, met }) => (
        <li key={key} className={`flex items-center gap-2 ${met ? 'text-green-800' : 'text-muted'}`}>
          {met ? <IconCheck className="size-4 shrink-0" /> : <span className="grid size-4 shrink-0 place-items-center" aria-hidden="true"><span className="size-1 rounded-full bg-current" /></span>}
          {label}<span className="sr-only">{met ? ' (terpenuhi)' : ' (belum terpenuhi)'}</span>
        </li>
      ))}
    </ul>
  );
}
