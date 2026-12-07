const labels = {
  PEMBIMBING: 'Pembimbing', REVIEWER: 'Reviewer', KAPRODI: 'Kaprodi',
  SEKPRODI: 'Sekprodi', ADMIN_PRODI: 'Admin Prodi', ADMIN_SISTEM: 'Admin Sistem', MAHASISWA: 'Mahasiswa',
};

export const roleLabel = (code) => labels[code] ?? code;

const academicRoles = ['REVIEWER', 'PEMBIMBING', 'KAPRODI'];

export function accountRoleOptions(heldRoles, manageableRoles, grantAllowed) {
  return academicRoles.map((code) => {
    const held = heldRoles.includes(code);
    const configured = manageableRoles.has(code);
    return {
      value: code,
      label: roleLabel(code),
      disabled: held || !grantAllowed || !configured,
      subtitle: held ? 'Sudah digunakan' : configured ? undefined : 'Belum tersedia di server',
    };
  });
}

export function accountPagination(pagination) {
  if (!pagination) return null;
  return { ...pagination, total_pages: Math.max(1, Math.ceil(pagination.total / pagination.limit)) };
}
