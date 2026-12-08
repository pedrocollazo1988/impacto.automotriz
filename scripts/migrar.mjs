// Aplica las migraciones de prisma/migrations antes del build (Hostinger).
// Se salta en CI o si DATABASE_URL no apunta a una base MySQL/MariaDB real.
// Con SEED_ON_BUILD=1 y la base vacía, carga además el catálogo inicial
// (npm run db:seed): así un sitio nuevo no arranca sin provincias ni productos.
// Con ORIGEN_DATABASE_URL (la base PostgreSQL de Vercel) copia todos los datos,
// fotos y vídeos incluidos, una sola vez: deja una marca en AuditLog y no repite.
import { execSync } from "node:child_process";

const url = process.env.DATABASE_URL ?? "";
if (process.env.CI || process.env.SKIP_MIGRATE || !/^mysql:\/\//.test(url)) {
  console.log("[migrar] sin migraciones (CI o sin DATABASE_URL de MySQL)");
} else {
  execSync("npx prisma migrate deploy", { stdio: "inherit" });
  const { PrismaClient } = await import("@prisma/client");
  if (process.env.ORIGEN_DATABASE_URL) {
    const prisma = new PrismaClient();
    const hecha = await prisma.auditLog.count({ where: { action: "copia.postgres" } });
    await prisma.$disconnect();
    if (hecha === 0) {
      console.log("[migrar] copiando los datos de la base PostgreSQL de origen");
      execSync("npx tsx scripts/copiar-postgres-a-mysql.ts", { stdio: "inherit" });
      const p2 = new PrismaClient();
      await p2.auditLog.create({ data: { staffName: "sistema", action: "copia.postgres", detail: "Datos copiados desde PostgreSQL" } });
      await p2.$disconnect();
    } else {
      console.log("[migrar] los datos de origen ya se copiaron antes: no se repite");
    }
  } else if (process.env.SEED_ON_BUILD === "1") {
    const prisma = new PrismaClient();
    const provincias = await prisma.province.count();
    await prisma.$disconnect();
    if (provincias === 0) {
      console.log("[migrar] base vacía: cargando el catálogo inicial");
      execSync("npm run db:seed", { stdio: "inherit" });
    } else {
      console.log("[migrar] la base ya tiene datos: no se carga el catálogo inicial");
    }
  }
}
