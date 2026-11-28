export function supervisorInheritanceSource(targetStage) {
  switch (targetStage) {
    case 'ISCP': return 'KP';
    case 'TA': return 'ISCP';
    default: return null;
  }
}
