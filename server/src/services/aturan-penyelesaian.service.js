import { authorizedProdiId } from './mahasiswa.service.js';
import { KonfigurasiError } from './konfigurasi-akademik.service.js';
import { TA_POLICY } from './ta-policy.service.js';

function requireConfigurableStage(stage) {
  if (stage === TA_POLICY.stage) {
    throw new KonfigurasiError(409, 'ATURAN_TA_TETAP', 'Minimum bimbingan TA ditetapkan oleh sistem.');
  }
}

const details = {
  tahap_akademik: { select: { id: true, kode_tahap: true, nama_tahap: true } },
  periode_akademik: { select: { id: true, tahun_ajaran: true, semester: true } },
  _count: { select: { penyelesaian: true } },
};

function present({ _count, ...row }) {
  return { ...row, dipakai_oleh_penyelesaian: _count.penyelesaian > 0 };
}

async function loadRule(db, id) {
  const rule = await db.aturanPenyelesaianTahap.findUnique({ where: { id }, include: details });
  if (!rule) throw new KonfigurasiError(404, 'ATURAN_TIDAK_DITEMUKAN', 'Aturan penyelesaian tidak ditemukan.');
  return rule;
}

export async function readCompletionRule(db, id) {
  await authorizedProdiId(db);
  return present(await loadRule(db, id));
}

export async function listCompletionRules(db, { page, limit, tahap, periode, is_aktif }) {
  await authorizedProdiId(db);
  const where = {
    ...(tahap !== undefined ? { tahap_akademik_id: tahap } : {}),
    ...(periode !== undefined ? { periode_akademik_id: periode } : {}),
    ...(is_aktif !== undefined ? { is_aktif } : {}),
  };
  const [rows, total] = await Promise.all([
    db.aturanPenyelesaianTahap.findMany({ where, include: details, orderBy: { id: 'desc' },
      skip: (page - 1) * limit, take: limit }),
    db.aturanPenyelesaianTahap.count({ where }),
  ]);
  return { items: rows.map(present), pagination: { page, limit, total, total_pages: Math.ceil(total / limit) } };
}

export async function createCompletionRule(db, actorId, input) {
  try {
    return await db.$transaction(async (tx) => {
      await authorizedProdiId(tx);
      const stage = await tx.tahapAkademik.findUnique({
        where: { id: input.tahap_akademik_id }, select: { kode_tahap: true },
      });
      const period = await tx.periodeAkademik.findUnique({
        where: { id: input.periode_akademik_id }, select: { id: true },
      });
      if (!period || !['KP', 'ISCP', 'TA'].includes(stage?.kode_tahap)) {
        throw new KonfigurasiError(400, 'VALIDATION_ERROR', 'Tahap atau periode akademik tidak valid.');
      }
      requireConfigurableStage(stage.kode_tahap);
      const row = await tx.aturanPenyelesaianTahap.create({
        data: { ...input, ditetapkan_oleh_user_id: actorId }, include: details,
      });
      return present(row);
    });
  } catch (error) {
    if (error.code === 'P2002') {
      throw new KonfigurasiError(409, 'DUPLICATE_CONFIGURATION', 'Aturan untuk tahap dan periode ini sudah ada.');
    }
    if (error.code === 'P2003') {
      throw new KonfigurasiError(409, 'CONFIGURATION_REFERENCED', 'Referensi konfigurasi berubah. Muat ulang data.');
    }
    throw error;
  }
}

export async function updateCompletionRule(db, actorId, id, input) {
  return db.$transaction(async (tx) => {
    await authorizedProdiId(tx);
    // ACC takes a shared lock on the same row until it commits.
    await tx.$queryRaw`SELECT id FROM aturan_penyelesaian_tahap WHERE id = ${id} FOR UPDATE`;
    const row = await loadRule(tx, id);
    requireConfigurableStage(row.tahap_akademik.kode_tahap);
    const keys = Object.keys(input).filter((key) => row[key] !== input[key]);
    if (!keys.length) return present(row);
    if (row._count.penyelesaian) {
      throw new KonfigurasiError(409, 'CONFIGURATION_REFERENCED', 'Aturan sudah dipakai untuk ACC penyelesaian.');
    }
    const updated = await tx.aturanPenyelesaianTahap.update({
      where: { id }, data: input, include: details,
    });
    await tx.auditLog.create({ data: {
      aktor_user_id: actorId, entitas: 'aturan_penyelesaian_tahap', entitas_id: BigInt(id),
      aksi: 'UPDATE_ATURAN_PENYELESAIAN',
      data_sebelum: Object.fromEntries(keys.map((key) => [key, row[key]])),
      data_sesudah: Object.fromEntries(keys.map((key) => [key, updated[key]])),
    } });
    return present(updated);
  }, { isolationLevel: 'ReadCommitted' });
}
