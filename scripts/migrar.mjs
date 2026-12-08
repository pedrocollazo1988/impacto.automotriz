// Aplica las migraciones de prisma/migrations antes del build (Hostinger).
// Se salta en CI o si DATABASE_URL no apunta a una base MySQL/MariaDB real.
// Con SEED_ON_BUILD=1 y la base vacía, carga además el catálogo inicial
// (npm run db:seed): así un sitio nuevo no arranca sin provincias ni productos.
// Con ORIGEN_DATABASE_URL (la base PostgreSQL de Vercel) copia todos los datos,
// fotos y vídeos incluidos, una sola vez: deja una marca en AuditLog y no repite.
import { execSync } from "node:child_process";
import crypto from "node:crypto";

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

  // Limpieza única del historial de clientes y pedidos (2026-12-08), con copia
  // de seguridad previa en tablas respaldo_*. Deja marca en AuditLog y no se repite.
  // Con SIN_LIMPIEZA=1 no se ejecuta.
  if (process.env.SIN_LIMPIEZA !== "1") {
    const { limpiarHistorial } = await import("./limpiar-historial.mjs");
    const prisma = new PrismaClient();
    try { await limpiarHistorial(prisma); } finally { await prisma.$disconnect(); }
  }

  // Con ASEGURAR_ADMIN=1, deja ADMIN_EMAIL como administrador con ADMIN_PASSWORD
  // (lo crea o le cambia la clave). Sirve para recuperar el acceso al panel sin
  // tocar la base a mano. Quitar la variable después de usarla.
  if (process.env.ASEGURAR_ADMIN === "1" && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = `${salt}:${crypto.scryptSync(process.env.ADMIN_PASSWORD, salt, 64).toString("hex")}`;
    const prisma = new PrismaClient();
    await prisma.staffUser.upsert({
      where: { email },
      create: { email, name: "Administrador", role: "ADMIN", passwordHash },
      update: { passwordHash, role: "ADMIN", active: true },
    });
    await prisma.$disconnect();
    console.log(`[migrar] administrador ${email} listo`);
  }
}
