const candidates = [
  ['reviewer.cadangan', 'Reviewer Cadangan QA', 'REVIEWER', 21],
  ['reviewer.slot', 'Reviewer Satu Slot QA', 'REVIEWER', 22],
  ['pembimbing.cadangan', 'Pembimbing Cadangan QA', 'PEMBIMBING', 23],
  ['pembimbing.waris', 'Pembimbing Warisan QA', 'PEMBIMBING', 24],
  ['pembimbing.purna', 'Pembimbing Purna QA', 'PEMBIMBING', 25],
];

async function seedCandidates(db, { account, stages, period, kaprodi }) {
  const profiles = new Map();
  let created = 0;
  for (const [login, name, role, index] of candidates) {
    const existing = await db.dosen.findFirst({ where: { user: { login_id: 'qa.' + login } },
      select: { id: true, user_id: true } });
    if (existing) {
      profiles.set(login, { id: existing.user_id, profileId: existing.id });
      continue;
    }
    const lecturer = await account(login, name, role, index);
    profiles.set(login, lecturer);
    created++;
    const scope = { dosen_id: lecturer.profileId, periode_akademik_id: period.id, diubah_oleh_user_id: kaprodi.id };
    if (login === 'reviewer.cadangan') {
      await db.kuotaReviewer.create({ data: { ...scope, cakupan: 'GABUNGAN', batas_kuota: 30 } });
    }
    if (login === 'reviewer.slot') {
      await db.kuotaReviewer.createMany({ data: stages.map(({ kode_tahap }) => ({
        ...scope, cakupan: kode_tahap, batas_kuota: 1,
      })) });
    }
    if (login === 'pembimbing.cadangan') {
      await db.kuotaBimbingan.create({ data: { ...scope, batas_kuota: 30 } });
    }
    if (login === 'pembimbing.purna') {
      await db.dosen.update({ where: { id: lecturer.profileId }, data: { status_data: 'NONAKTIF' } });
    }
  }
  return { profiles, created };
}

export async function seedQaKaprodi(db, { account, seed, settings, kaprodi }) {
  const { profiles, created } = await seedCandidates(db, { account, stages: settings.stages,
    period: settings.current, kaprodi });
  const slotReviewer = profiles.get('reviewer.slot');
  const reserveSupervisor = profiles.get('pembimbing.cadangan');
  const inheritedSupervisor = profiles.get('pembimbing.waris');
  const formerSupervisor = profiles.get('pembimbing.purna');

  async function draft(row, lecturer, kind) {
    if (row) await db.drafPenugasanDosen.create({ data: { pengajuan_id: row.id,
      dosen_id: lecturer.profileId, jenis_penugasan: kind, urutan: 1, diubah_oleh_user_id: kaprodi.id } });
  }

  for (const [order, stage] of settings.stages.entries()) {
    const add = (key, index, scenario) => seed(order, stage, 'kaprodi.' + key, scenario, 300 + order * 30 + index);
    await add('reviewer.satuan', 1, { status: 'DIAJUKAN' });
    for (const [suffix, index] of [['a', 2], ['b', 3]]) {
      await draft(await add('reviewer.massal.' + suffix, index, { status: 'DIAJUKAN' }), slotReviewer, 'REVIEWER');
    }
    await add('reviewer.ganti', 4, { status: 'DIAJUKAN', revision: true });

    await add('pembimbing.ganti', 5, { status: 'ACC' });
    const locked = await add('pembimbing.terkunci', 6, { status: 'ACC' });
    if (locked) await db.bimbingan.create({ data: { pengajuan_id: locked.id, jenis_bimbingan: 'OFFLINE',
      ringkasan: 'Draf sesi pertama untuk menguji penguncian pergantian Pembimbing.' } });

    if (stage.kode_tahap === 'KP') {
      await add('pembimbing.siap', 7, { status: 'ACC', supervisorPending: true });
      for (const [suffix, index] of [['a', 8], ['b', 9]]) {
        await draft(await add('pembimbing.massal.' + suffix, index, { status: 'ACC', supervisorPending: true }),
          reserveSupervisor, 'PEMBIMBING');
      }
      continue;
    }
    await add('pembimbing.siap', 7, { status: 'ACC', supervisorPending: true, sourceSupervisor: inheritedSupervisor });
    const continuation = await add('pembimbing.lanjut', 8, { status: 'ACC', supervisorPending: true,
      path: 'LANJUT', sourceSupervisor: inheritedSupervisor });
    await draft(continuation, inheritedSupervisor, 'PEMBIMBING');
    await add('pembimbing.otomatis', 9, { status: 'ACC', reviewerPending: true, sourceSupervisor: inheritedSupervisor });
    await add('pembimbing.manual', 10, { status: 'ACC', supervisorPending: true, sourceSupervisor: formerSupervisor });
  }
  return created;
}
