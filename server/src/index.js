import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const profilePath = process.env.DOTENV_CONFIG_PATH;
const env = dotenv.config({ path: profilePath || path.resolve(__dirname, '../.env') });
if (profilePath && env.error) {
  console.error('SIPKITA API gagal dimulai: file konfigurasi profil tidak dapat dibaca.');
  process.exit(1);
}
if (!profilePath) dotenv.config();

const { getJwtConfig } = await import('./security/jwt.js');

try {
  getJwtConfig();
} catch (error) {
  console.error(
    `SIPKITA API gagal dimulai: ${error.message} Atur JWT_ACCESS_SECRET_BASE64 dari minimal 32 byte acak atau periksa JWT_ACCESS_EXPIRES_IN_SECONDS (1 sampai 3600). Lihat README.md.`
  );
  process.exit(1);
}

const { default: app } = await import('./app.js');
const { disconnectPrisma } = await import('./config/prisma.js');
const port = Number(process.env.PORT) || 5000;
const server = app.listen(port, () => {
  console.log(`SIPKITA API berjalan di http://localhost:${port}`);
});

async function shutdown() {
  server.close(async () => {
    await disconnectPrisma();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
