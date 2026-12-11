export async function lockStudentApplications(tx, studentId) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(20261105, ${studentId}::int) IS NULL AS locked`;
}

// Fase H, I, and J use this lock before reading or changing an application's execution state.
export async function lockApplication(tx, id) {
  try {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(20261108, ${id}::int) IS NULL AS locked`;
    // At Serializable, a locking read rejects a snapshot that predates a committed status change.
    await tx.$queryRaw`SELECT id FROM pengajuan WHERE id = ${id} FOR UPDATE`;
  } catch (error) {
    const sqlState = error.meta?.code ?? error.meta?.driverAdapterError?.cause?.originalCode;
    if (error.code === 'P2010' && ['40001', '40P01'].includes(sqlState)) {
      throw Object.assign(new Error('Concurrent KP application update.', { cause: error }), { code: 'P2034' });
    }
    throw error;
  }
}
