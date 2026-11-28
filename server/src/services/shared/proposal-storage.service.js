import { RegularApplicationError } from './pengajuan-reguler-rules.service.js';
import { getStorageBucketName, getSupabaseClient, isSupabaseStorageConfigured } from '../supabase-storage.service.js';
export async function assertPrivateStorage() {
  if (!isSupabaseStorageConfigured()) return;
  const {
    data: bucket,
    error
  } = await getSupabaseClient().storage.getBucket(getStorageBucketName());
  if (error || bucket?.public !== false) {
    throw new RegularApplicationError(503, 'PRIVATE_STORAGE_UNAVAILABLE', 'Penyimpanan dokumen privat tidak tersedia.');
  }
}
