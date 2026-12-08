import { eq } from "drizzle-orm";
import { db } from "@/db";
import { limites } from "@/db/schema";

export const ipDe = (req: Request) => (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "desconocida";

/** true = permitido. Cuenta cada llamada dentro de la ventana; al superar `max` devuelve false. */
export async function limitar(clave: string, max: number, ventanaSeg: number) {
  const ahora = Math.floor(Date.now() / 1000);
  const [r] = await db.select().from(limites).where(eq(limites.clave, clave));
  if (!r || ahora - r.inicio > ventanaSeg) {
    await db.insert(limites).values({ clave, cuenta: 1, inicio: ahora }).onConflictDoUpdate({ target: limites.clave, set: { cuenta: 1, inicio: ahora } });
    return true;
  }
  if (r.cuenta >= max) return false;
  await db.update(limites).set({ cuenta: r.cuenta + 1 }).where(eq(limites.clave, clave));
  return true;
}
export const reiniciarLimite = (clave: string) => db.delete(limites).where(eq(limites.clave, clave));
