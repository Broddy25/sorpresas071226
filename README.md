# Dar Sorpresa

Sistema de sorpresas mensuales: inscripción con comprobante de pago (OCR en el navegador), verificación, **12 seleccionados el día 28**, emisión el día 1 e informes a `lochitaclub@gmail.com` (mensual el día 2 y **diario de avance del fondo**).

**Stack:** Next.js 16 · React 19 · Drizzle ORM · Turso (libSQL) · Tailwind 4 · Tesseract.js

## Menú principal

| Sección | Acceso | Contenido |
|---|---|---|
| **Inscribir miembro** | público | Formulario + comprobante. Límite de 15 inscripciones/hora por conexión. |
| **Admin** | clave de **4 letras + 4 números** | 12 seleccionados y emisión (Ciclo) · Lista de nombres y apellidos · Miembros y verificación · Informes (diario y mensual) · Variables de Vercel · Seguridad (cambiar clave) |

Públicamente solo se ven cifras agregadas (miembros, total, fondo). Los datos personales, comprobantes y la lista de 12 solo se ven dentro del Admin.

## Reglas

- Fondo sorpresa = **25 %** del total **verificado**, dividido entre **12**. Montos en **céntimos** enteros; los céntimos sobrantes se reparten de a 1 entre las primeras posiciones.
- Del celular de origen solo se guardan los **últimos 4 dígitos** (también en el texto del OCR).
- No se acepta la misma **referencia** dos veces, ni al mismo remitente dos veces en un periodo.
- Una vez **emitido** el ciclo no se modifican inscripciones ni la lista.
- **Clave del Admin:** exactamente **4 letras y 4 números**. La clave **inicial** es la de la variable `ADMIN_PASSWORD` (en `.env.example`: `ABCD1234`). Al entrar, el Admin avisa que sigues con la clave inicial y la cambias en **Admin → Seguridad**; la nueva se guarda cifrada (PBKDF2) en Turso y `ADMIN_PASSWORD` deja de usarse. Tras **5 intentos fallidos** se bloquea 15 minutos por conexión.

> `ABCD1234` es una clave conocida: úsala solo para el primer ingreso y cámbiala de inmediato (la app rechaza claves obvias como esa al cambiarla). Mantén el repositorio **privado**, porque `.env.example` la muestra. En producción no existe clave por defecto: sin `ADMIN_PASSWORD` en Vercel nadie puede entrar. Solo con `npm run dev` y sin la variable se usa `ABCD1234`.

## Informes

- **Diario de avance del fondo** (Admin → Informes): total verificado acumulado, fondo 25 %, por persona, verificado hoy y ayer, promedio diario, proyección a fin de mes, pendientes y detalle día por día (según la fecha de verificación, hora de Venezuela). El botón lo genera y envía en el momento. GitHub Actions lo pide solo cada día a las 18:00 (Venezuela).
- **Mensual (día 2):** lo envía el cron de Vercel (`vercel.json`) si el ciclo está emitido.
- Sin `RESEND_API_KEY` los botones registran el informe y abren tu correo (`mailto:`); los envíos automáticos requieren esa clave. Con el remitente de prueba de Resend solo se puede enviar al correo dueño de la cuenta de Resend: para otro destino, verifica un dominio propio y ajusta `MAIL_FROM`.

## 1. Turso

```bash
turso auth login
turso db create dar-sorpresa
turso db show dar-sorpresa --url        # -> TURSO_DATABASE_URL
turso db tokens create dar-sorpresa     # -> TURSO_AUTH_TOKEN
```

## 2. Local

```bash
npm install
cp .env.example .env.local     # completa los valores (ADMIN_PASSWORD ya trae la clave inicial)
npm run db:push                # crea / actualiza las tablas
npm run dev                    # http://localhost:3000
```

Sin `TURSO_DATABASE_URL` se usa un archivo `local.db`. Haz `git add package-lock.json` después del primer `npm install`.

## 3. GitHub

```bash
git init && git add . && git commit -m "Dar Sorpresa v3"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/dar-sorpresa.git
git push -u origin main
```

El workflow está en `.github/workflows/dar-sorpresa.yml`. En el repositorio: **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Para qué | Valor |
|---|---|---|
| `APP_URL` | informe diario | `https://TU-APP.vercel.app` |
| `CRON_SECRET` | informe diario | el mismo que en Vercel |
| `TURSO_DATABASE_URL` | job `db-push` (opcional) | URL de Turso |
| `TURSO_AUTH_TOKEN` | job `db-push` (opcional) | token de Turso |

Jobs del workflow: **ci** (typecheck, lint y build en cada push/PR), **informe-diario** (cron diario + botón manual en la pestaña *Actions → Run workflow*) y **db-push** (manual). GitHub pausa los workflows programados tras 60 días sin actividad en el repositorio.

## 4. Vercel

Importa el repositorio y agrega en **Environment Variables**:

| Variable | Valor |
|---|---|
| `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` | de Turso |
| `ADMIN_PASSWORD` | clave inicial: `ABCD1234` (luego se cambia en Admin → Seguridad) |
| `SESSION_SECRET` | `openssl rand -hex 32` |
| `CRON_SECRET` | `openssl rand -hex 32` |
| `RESEND_API_KEY`, `MAIL_FROM` | opcionales (envío automático) |

Después de **Deploy**, entra a *Admin → Variables de Vercel*: muestra qué variables están bien configuradas (nunca sus valores). Vercel no deja editar variables desde la propia app: se cambian en *Settings → Environment Variables* y se hace Redeploy. Si ya tenías una base creada con la versión anterior, vuelve a correr `npm run db:push` (agrega columnas y una tabla).

## Estructura

```
.github/workflows/  dar-sorpresa.yml (CI + informe diario + db-push)
src/app/            página principal y API (/api/...)
src/components/     Formulario, Admin, Ciclo, Miembros, Informe, InformeDiario, Config
src/db/             esquema Drizzle (Turso) y conexión
src/lib/            reparto, ciclo, OCR, auth, límites, informes
```
