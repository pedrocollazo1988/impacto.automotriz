// Copia todos los datos de la base PostgreSQL antigua (Vercel) a la nueva
// MySQL/MariaDB (Hostinger). La base de destino debe tener ya las migraciones
// aplicadas (npx prisma migrate deploy). Se puede repetir: vacía cada tabla de
// destino antes de copiarla.
//
//   ORIGEN_DATABASE_URL="postgresql://..." DATABASE_URL="mysql://..." npx tsx scripts/copiar-postgres-a-mysql.ts
process.env.TZ = "UTC";
import { Client } from "pg";
import mysql from "mysql2/promise";

const origen = process.env.ORIGEN_DATABASE_URL;
const destino = process.env.DATABASE_URL;
if (!origen?.startsWith("postgres") || !destino?.startsWith("mysql://")) {
  console.error("Faltan ORIGEN_DATABASE_URL (postgresql://...) y DATABASE_URL (mysql://...)");
  process.exit(1);
}

const aValor = (v: unknown) => {
  if (v === null || v === undefined) return null;
  if (v instanceof Date || Buffer.isBuffer(v)) return v;
  if (Array.isArray(v) || typeof v === "object") return JSON.stringify(v);
  return v;
};

async function main() {
  const pg = new Client({ connectionString: origen, ssl: /sslmode=require|neon|supabase|vercel/.test(origen!) ? { rejectUnauthorized: false } : undefined });
  await pg.connect();
  const my = await mysql.createConnection({ uri: destino, timezone: "Z", multipleStatements: false });
  await my.query("SET FOREIGN_KEY_CHECKS = 0");

  const [tablas] = await my.query<mysql.RowDataPacket[]>(
    "SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME <> '_prisma_migrations'",
  );
  const resumen: string[] = [];
  for (const { t } of tablas as { t: string }[]) {
    const { rows: existe } = await pg.query("SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1", [t]);
    if (!existe.length) { resumen.push(`${t}: no existe en el origen, se deja vacía`); continue; }
    const [colsMy] = await my.query<mysql.RowDataPacket[]>(
      "SELECT COLUMN_NAME AS c, IS_NULLABLE AS n, DATA_TYPE AS tipo, COLUMN_DEFAULT AS d FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?", [t]);
    // Columnas NOT NULL: un NULL del origen (columna añadida después en
    // Postgres, p. ej. listas vacías) se guarda con el valor por defecto de la
    // columna, o con una lista JSON vacía / texto vacío si no tiene.
    type Col = { c: string; n: string; tipo: string; d: string | null };
    const relleno = new Map<string, string>();
    for (const r of colsMy as Col[]) {
      if (r.n !== "NO") continue;
      if (r.d !== null && r.d !== "NULL") relleno.set(r.c, "DEFAULT");
      else if (/json|longtext/i.test(r.tipo)) relleno.set(r.c, "'[]'");
      else if (/char|text/i.test(r.tipo)) relleno.set(r.c, "''");
    }
    const { rows: colsPg } = await pg.query<{ c: string }>(
      "SELECT column_name AS c FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1", [t]);
    const enPg = new Set(colsPg.map((r) => r.c));
    const cols = (colsMy as { c: string }[]).map((r) => r.c).filter((c) => enPg.has(c));
    const faltan = (colsMy as { c: string }[]).map((r) => r.c).filter((c) => !enPg.has(c));

    await my.query(`DELETE FROM \`${t}\``);
    const { rows } = await pg.query(`SELECT ${cols.map((c) => `"${c}"`).join(", ")} FROM "${t}"`);
    // Las fotos guardadas en la base pesan: una por consulta para no pasar
    // del max_allowed_packet del servidor.
    const lote = t === "MediaFile" ? 1 : 200;
    for (let i = 0; i < rows.length; i += lote) {
      const parte = rows.slice(i, i + lote);
      const valores: unknown[] = [];
      const marcas = parte.map((r) => `(${cols.map((c) => {
        const v = aValor(r[c]);
        if (v === null && relleno.has(c)) return relleno.get(c)!;
        valores.push(v);
        return "?";
      }).join(", ")})`).join(", ");
      await my.query(
        `INSERT INTO \`${t}\` (${cols.map((c) => `\`${c}\``).join(", ")}) VALUES ${marcas}`,
        valores,
      );
    }
    resumen.push(`${t}: ${rows.length} filas${faltan.length ? ` (sin origen, quedan con su valor por defecto: ${faltan.join(", ")})` : ""}`);
  }

  await my.query("SET FOREIGN_KEY_CHECKS = 1");
  await pg.end();
  await my.end();
  console.log(resumen.join("\n"));
}

main().catch((e) => { console.error(e); process.exit(1); });
