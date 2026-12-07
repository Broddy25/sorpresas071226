# Dar Sorpresa

Sistema de sorpresas mensuales: inscripción de miembros con comprobante de pago (OCR en el navegador), verificación, lista de 12 seleccionados el día 28, emisión el día 1 e informe el día 2 a `lochitaclub@gmail.com`.

**Stack:** Next.js 16 · React 19 · Drizzle ORM · Turso (libSQL) · Tailwind 4 · Tesseract.js

## Reglas del sistema

- Fondo sorpresa = **25 %** del total de comprobantes **verificados**, dividido entre **12**.
- Los montos se guardan en **céntimos** (enteros). Los céntimos que sobran se reparten de a 1 entre las primeras posiciones.
- Del celular de origen solo se guardan los **últimos 4 dígitos**, también en el texto del OCR.
- No se acepta la misma **referencia** dos veces, ni al mismo remitente dos veces en un periodo.
- Una vez **emitido** el ciclo, ya no se pueden modificar inscripciones ni la lista.
- Todo el sistema está protegido con una clave de administrador.

## 1. Base de datos en Turso

```bash
# instalar CLI: https://docs.turso.tech/cli/installation
turso auth login
turso db create dar-sorpresa
turso db show dar-sorpresa --url        # -> TURSO_DATABASE_URL
turso db tokens create dar-sorpresa     # -> TURSO_AUTH_TOKEN
```

## 2. Local

```bash
npm install
cp .env.example .env.local     # completa los valores
npm run db:push                # crea las tablas en Turso
npm run dev                    # http://localhost:3000
```

Si dejas `TURSO_DATABASE_URL` vacío en local, se usa un archivo `local.db`.

## 3. GitHub

```bash
git init
git add .
git commit -m "Dar Sorpresa v2"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/dar-sorpresa.git
git push -u origin main
```

`.env.local` y `local.db` están en `.gitignore`: nunca se suben.

## 4. Vercel

1. En vercel.com: **Add New → Project → importa el repositorio**.
2. En **Environment Variables** agrega:

| Variable | Valor |
|---|---|
| `TURSO_DATABASE_URL` | URL `libsql://...` de tu base |
| `TURSO_AUTH_TOKEN` | token de Turso |
| `ADMIN_PASSWORD` | la clave para entrar al sistema |
| `SESSION_SECRET` | `openssl rand -hex 32` |
| `CRON_SECRET` | `openssl rand -hex 32` |
| `RESEND_API_KEY` | *(opcional)* envío automático del informe |
| `MAIL_FROM` | *(opcional)* remitente verificado en Resend |

3. **Deploy**. Las tablas ya se crearon en el paso 2 (`npm run db:push`); Vercel no las crea solo.
4. Comprueba `https://TU-APP.vercel.app/api/health` → `{"ok":true}`.

## Informe del día 2

- `vercel.json` programa un cron el día 2 de cada mes (10:00 hora de Venezuela) que envía el informe del mes anterior **si el ciclo está emitido** y existe `RESEND_API_KEY`.
- Sin `RESEND_API_KEY`, el botón **Enviar informe** registra el informe y abre tu correo (`mailto:`) para enviarlo a mano.
- Con el remitente de prueba de Resend (`onboarding@resend.dev`) solo se puede enviar al correo dueño de la cuenta de Resend. Para enviar a otro destino, verifica un dominio propio y ajusta `MAIL_FROM`.

## Estructura

```
src/app/            páginas (/ y /login) y API (/api/...)
src/components/     Formulario, Miembros, Ciclo, Informe
src/db/             esquema Drizzle (SQLite/Turso) y conexión
src/lib/            reparto, estados del ciclo, OCR, autenticación, informe
```
