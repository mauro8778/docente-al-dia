# DocenteAlDía

**Asistente previo y seguimiento de licencias docentes para Provincia de Buenos Aires (Portal ABC).**

`DocenteAlDía` ayuda a docentes de la Provincia de Buenos Aires a preparar, validar y dar seguimiento a sus licencias antes y después de cargarlas en el portal ABC: calcula plazos de carga según el Estatuto Docente (Ley 10.579), genera el checklist específico por tipo de licencia, comprime certificados médicos por debajo de 2 MB desde el navegador y mantiene un historial filtrable por estado y búsqueda.

---

## Arranque rápido (1 solo comando)

Requisitos: **Node.js >= 20** y **npm**. No requiere Docker ni base de datos externa.

```bash
npm install
npm run dev
```

Con ese único comando se compila `@docente-al-dia/shared` y se levantan en paralelo:
- **Frontend (React + Vite):** `http://localhost:5173` (con proxy de `/api` hacia el backend)
- **Backend (NestJS + SQLite):** `http://localhost:4000` (auto-crea las tablas y carga 7 licencias de ejemplo en `server/data/docente-al-dia.sqlite` si la base está vacía)

**Usuario demo activo en el MVP:** `María Laura Gómez · DNI 32.458.910` (sin login para priorizar el núcleo funcional).

### Comandos de verificación y pruebas

```bash
npm run typecheck   # Compilación y verificación estricta en shared, server y client
npm run lint        # ESLint en todo el monorepo (prohíbe any y @ts-ignore)
npm test            # Pruebas unitarias y de integración (shared + server + client)
npm run build       # Build completo de producción
npm run test:e2e    # Prueba E2E con Playwright (levanta npm run dev automáticamente)
```

> Si ejecutás `npm run test:e2e` por primera vez en una máquina limpia, instalá el navegador de Playwright con `npx playwright install chromium`.

---

## El problema que resuelve

En la rutina docente bonaerense, tramitar una licencia implica cumplir plazos cortos (24, 48 o 72 horas según el encuadre), adjuntar certificados legibles que no superen el peso admitido por el portal ABC y recordar requisitos distintos según el motivo. Cuando un archivo excede el peso, falta una firma o se carga fuera de término, la licencia es observada o rechazada con impacto directo en los haberes.

`DocenteAlDía` centraliza ese paso previo y el seguimiento posterior en una herramienta simple, rápida y pensada para usarse desde la computadora o el celular.

---

## Alcance del MVP vs. próximas etapas

### Qué entró en este MVP
- **Listado paginado y filtrable en la URL** (`/?estado=...&q=...&page=...`) con debounce en búsqueda (por escuela, observaciones, tipo o **N° de trámite ABC**), `AbortController` para descartar respuestas obsoletas y estados explícitos de carga, error (con reintento) y vacío.
- **Creación y edición de licencias** con validación compartida (Zod en cliente y servidor), indicadores de plazo de carga ABC según tipo de licencia y **pre-carga opcional de datos desde la foto del certificado con Gemini IA** (si el servidor tiene `GEMINI_API_KEY` configurada).
- **Vista de detalle guiada en 3 pasos claros:**
  1. **Preparar requisitos y certificado médico:** checklist interactivo (optimista + reversión automática por ítem ante fallos `500` con `role="alert"`) y compresor de certificado en `<canvas>` por debajo de 2 MB listo para subir a ABC.
  2. **Cargar en ABC y guardar tu constancia:** resumen copiable en 1 clic (escuela, encuadre Ley 10.579, fechas, días corridos y archivo), enlace directo a `abc.gob.ar`, registro de **N° de trámite ABC** y resguardo de la **captura o PDF de constancia de envío** (al subirla, la licencia pasa automáticamente a `cargada_en_abc`).
  3. **Seguimiento e historial del trámite:** cambio de estado optimista, **motivo de observación o rechazo**, y **línea de tiempo cronológica** persistida en SQLite (`licencia_eventos`).
- **Accesibilidad 100 % por teclado** (`<button>`, `<label>`, `<select>`, `:focus-visible`, `aria-invalid`, `aria-describedby` y gestión de foco).
- **Suite completa de pruebas** (unitarias, componentes, integración HTTP sobre SQLite `:memory:` y E2E con Playwright) + CI en GitHub Actions.

### Qué quedó para después (y por qué)
- **Automatización o login directo al portal ABC:** el portal oficial no expone una API pública y requiere credenciales personales del docente; por seguridad no se piden contraseñas externas. Por eso el MVP resuelve el flujo completo **antes, durante y después** de la carga (ficha copiable + constancia + N° de trámite + historial).
- Autenticación real de docentes (login con JWT en cookie `httpOnly` y aislamiento multi-usuario).
- Recordatorios proactivos por correo electrónico o WhatsApp antes del vencimiento del plazo de carga.
- Panel de equipo directivo / secretaría escolar y exportación de reportes.

---

## Decisiones técnicas importantes

- **Monorepo npm workspaces (`shared`, `server`, `client`) con TypeScript estricto:** `tsconfig.base.json` activa `"strict": true`, `noImplicitAny`, `noUnusedLocals` y `noUnusedParameters`. `eslint.config.mjs` prohíbe `@typescript-eslint/no-explicit-any` y `@ts-ignore` / `@ts-expect-error` / `@ts-nocheck`. El paquete `shared` se compila en CJS y ESM para que NestJS y Vite consuman exactamente el mismo contrato.
- **Validación Zod compartida en frontera y runtime:** `crearLicenciaSchema` y `validarConEsquema` viven en `shared/src/licencia.schema.ts` y los usan tanto `FormularioLicencia.tsx` como `ZodValidationPipe` en NestJS. Además, el cliente valida las respuestas HTTP en runtime en `client/src/api/http.ts` (`pedirJson`) con esquemas Zod de respuesta sin usar casteos `as`.
- **NestJS + SQLite (`better-sqlite3`) con auto-seed:** elegí NestJS (estructura modular con Controller → Pipe → Service → DatabaseService) y SQLite embebido con consultas SQL preparadas y transacciones para evitar que quien evalúa necesite levantar Docker o Postgres. Se incluye un seed realista de 7 licencias (incluyendo `rechazada`) para ver paginación (`pageSize=5`) y plazos desde el primer arranque.
- **Búsqueda y filtros en URL con `AbortController`:** `useFiltrosUrl` usa `useSearchParams` validado con `.catch()` en Zod (tolerante a URLs malformadas), aplica `push` en cambios de estado/página (para preservar historial «Atrás») y `replace` + debounce de 300 ms en texto de búsqueda. `useLicencias` cancela la petición anterior con `AbortController` y descarta respuestas tardías con `signal.aborted`.
- **Actualización optimista por ítem con reversión funcional:** tanto `ChecklistLicencia` como `SelectorEstado` reflejan el cambio al instante y revierten **únicamente el ítem fallido** usando actualización funcional (`setItems(actuales => ...)`), evitando pisar clics concurrentes sobre otros ítems y mostrando un aviso `role="alert"`.
- **Cómo provocar y verificar el fallo `500`:**
  - Desde la **UI** en el detalle de cualquier licencia (`/licencias/:id`): activá la casilla **`Simular fallo del servidor (500)`** y marcá un ítem del checklist o cambiá el estado.
  - En el **listado**: agregá `?simularError=true` a la URL (`http://localhost:5173/?simularError=true`).
  - Por **API (`curl`)**: enviá el header `x-simular-error: true`:
    ```bash
    curl -i -X PATCH http://localhost:4000/api/licencias/lic-001/estado \
      -H "Content-Type: application/json" \
      -H "x-simular-error: true" \
      -d '{"estado":"aprobada"}'
    ```
- **Configuración opcional de IA (`GEMINI_API_KEY`):** el endpoint `POST /api/licencias/analizar-certificado` usa `@google/genai` (por defecto `gemini-2.5-flash`) para sugerir datos del formulario desde la foto del certificado. Si la variable `GEMINI_API_KEY` no está definida en el servidor, devuelve `503` con un mensaje claro y todo el resto de la aplicación funciona normalmente.
- **Puertos locales:** Vite corre en `5173` y NestJS en `4000` (configurable por `PORT`) para evitar colisiones habituales con el puerto `3000`/`3001`.

---

## Arquitectura de evolución a producción en AWS

El MVP corre en local con cero fricción, pero su arquitectura modular permite migrar a producción en AWS con cambios acotados y sin reescribir la lógica de dominio:

```mermaid
flowchart LR
  U["Docente (Navegador)"] --> CF["CloudFront + S3 (Frontend estático)"]
  U --> API["ALB / API Gateway"]
  API --> ECS["ECS Fargate / App Runner (NestJS)"]
  ECS --> RDS[("Amazon RDS PostgreSQL")]
  ECS -- "Pre-Signed URL" --> S3Cert[("S3 Privado Cifrado (KMS)")]
  U -- "Upload directo cifrado" --> S3Cert
  ECS --> SQS["Amazon SQS / EventBridge"]
  SQS --> W["Workers asíncronos (OCR + Recordatorios)"]
```

1. **Frontend estático en S3 + CloudFront:** el build de Vite (`client/dist`) se sirve desde un bucket privado de S3 detrás de CloudFront con caché inmutable para assets con hash y HTTPS administrado por ACM.
2. **API NestJS en ECS Fargate o AWS App Runner:** el backend sin estado escala horizontalmente en contenedores detrás de un Application Load Balancer, manteniendo la misma estructura de módulos, pipes Zod y servicios.
3. **Migración de SQLite a Amazon RDS PostgreSQL:** `DatabaseService` concentra todo el acceso SQL parametrizado. Reemplazar SQLite por PostgreSQL en RDS (Multi-AZ para alta disponibilidad) permite concurrencia de escritura real, backups automáticos y migraciones versionadas.
4. **Certificados médicos en S3 privado cifrado con Pre-Signed URLs:** en el MVP el certificado optimizado se almacena como `dataUrl` por simplicidad; al tratar **datos sensibles de salud**, en producción los archivos deben viajar directo desde el navegador hacia un bucket **S3 privado con cifrado SSE-KMS**, bloqueando acceso público y usando **Pre-Signed URLs temporales** generadas por NestJS tras validar autenticación y pertenencia de la licencia, guardando en RDS únicamente la clave S3 y sus metadatos.
5. **Workers asíncronos con SQS y EventBridge:** al adjuntar un certificado o crear una licencia, un evento en EventBridge / SQS dispara workers desacoplados para extracción OCR de matrícula/días y envío de recordatorios previos al vencimiento del plazo ABC sin bloquear las respuestas HTTP.

---

## Punto del núcleo → Dónde se demuestra

| Punto del núcleo | Qué exige | Dónde se demuestra (código y tests) |
| --- | --- | --- |
| **1. TypeScript estricto** | `strict: true`, cero `any`, cero `@ts-ignore` | [tsconfig.base.json](tsconfig.base.json), [eslint.config.mjs](eslint.config.mjs), exhaustividad con `assertNever` en [shared/src/reglas-abc.ts](shared/src/reglas-abc.ts); verificación con `npm run typecheck && npm run lint`. |
| **2. Esquema compartido front + back** | Misma validación y mismos mensajes por campo en formulario y API | [shared/src/licencia.schema.ts](shared/src/licencia.schema.ts) (`crearLicenciaSchema`, `validarConEsquema`), [server/src/common/zod-validation.pipe.ts](server/src/common/zod-validation.pipe.ts), [client/src/components/FormularioLicencia.tsx](client/src/components/FormularioLicencia.tsx); tests en [shared/src/licencia.schema.test.ts](shared/src/licencia.schema.test.ts), [server/src/licencias/licencias.service.test.ts](server/src/licencias/licencias.service.test.ts) y [client/src/components/FormularioLicencia.test.tsx](client/src/components/FormularioLicencia.test.tsx). |
| **3. Actualización optimista + rollback + aviso** | Cambio inmediato, reversión ante fallo `500` y alerta visible | [client/src/components/ChecklistLicencia.tsx](client/src/components/ChecklistLicencia.tsx), [client/src/components/SelectorEstado.tsx](client/src/components/SelectorEstado.tsx), [server/src/common/simular-error.ts](server/src/common/simular-error.ts); test unitario en [client/src/components/ChecklistLicencia.test.tsx](client/src/components/ChecklistLicencia.test.tsx) y flujo E2E en [e2e/flujo-principal.spec.ts](e2e/flujo-principal.spec.ts). |
| **4. Estado en la URL** | Filtros y página sincronizados con URL compartible e historial «Atrás» | [client/src/hooks/useFiltrosUrl.ts](client/src/hooks/useFiltrosUrl.ts) (`useSearchParams`, `push` para estado/página, `replace` para texto) y [client/src/pages/ListadoLicenciasPage.tsx](client/src/pages/ListadoLicenciasPage.tsx). |
| **5. Cancelación y descarte de respuestas viejas** | `AbortController` + descarte de respuestas fuera de orden | [client/src/hooks/useLicencias.ts](client/src/hooks/useLicencias.ts) y [client/src/api/licencias.api.ts](client/src/api/licencias.api.ts); test de desorden (`"sal"` lenta vs `"salud"` rápida) en [client/src/hooks/useLicencias.test.tsx](client/src/hooks/useLicencias.test.tsx). |
| **6. Estados carga, error y vacío** | Carga (`role="status"`), error con reintento (`role="alert"`) y vacío accionable | [client/src/components/EstadosVista.tsx](client/src/components/EstadosVista.tsx) (`Cargando`, `ErrorConReintento`, `EstadoVacio` en dos variantes) usado en [ListadoLicenciasPage.tsx](client/src/pages/ListadoLicenciasPage.tsx) y [DetalleLicenciaPage.tsx](client/src/pages/DetalleLicenciaPage.tsx). |
| **7. Accesibilidad y teclado 100 %** | Controles nativos, `<label>`, `aria-invalid`/`aria-describedby`, foco y `:focus-visible` | [client/src/styles.css](client/src/styles.css), [FormularioLicencia.tsx](client/src/components/FormularioLicencia.tsx) (foco al primer campo inválido y bloqueo de doble envío) y [DetalleLicenciaPage.tsx](client/src/pages/DetalleLicenciaPage.tsx). |
| **8. Prueba E2E y arranque en 1 comando** | `npm run dev` + E2E con selectores accesibles (`getByRole`, `getByLabel`) | [package.json](package.json), [playwright.config.ts](playwright.config.ts), [e2e/flujo-principal.spec.ts](e2e/flujo-principal.spec.ts) y pipeline CI en [.github/workflows/ci.yml](.github/workflows/ci.yml). |

---

## Uso de IA (criterio de ingeniería y revisión)

Este proyecto se desarrolló asistido por **Antigravity** bajo una planificación por etapas definida por el autor y revisando cada pieza con criterio de Code Review antes de integrarla.

- **Para qué se usó:** acelerar el scaffold del monorepo (`shared`, `server`, `client`), generar borradores iniciales de componentes, configurar las suites de tests (Vitest, Testing Library y Playwright) y redactar la base de la documentación.
- **Decisiones y correcciones técnicas aplicadas sobre el código generado:**
  1. **Rollback optimista por ítem con updater funcional (`setItems(actuales => ...)`):** en lugar de restaurar un *snapshot* completo de la lista ante un error `500` (que habría pisado clics concurrentes sobre otros ítems), el catch revierte únicamente el `itemId` fallido usando el estado más reciente.
  2. **Separación entre `push` y `replace` en `useSearchParams`:** los cambios de filtro por estado y paginación usan `push` para que el botón «Atrás» del navegador vuelva al estado previo, mientras que la búsqueda por texto usa debounce de 300 ms con `replace: true` para no ensuciar el historial letra por letra.
  3. **Identidad de dominio y estado `rechazada`:** se consolidó la marca y los paquetes bajo `@docente-al-dia/*` (`DocenteAlDía`) y se incorporó el estado `rechazada` dentro de `ESTADOS_LICENCIA` (verificado en compilación con `assertNever`), contemplando el escenario real que deriva en descuentos salariales en PBA.
  4. **Stack y puertos locales:** se mantuvo NestJS + SQLite embebido con auto-seed para priorizar arranque sin Docker, y se configuró el backend en el puerto `4000` (en lugar de `3000`/`3001`) para convivir con servicios locales sin conflictos.
  5. **Validación runtime de respuestas HTTP sin `as`:** se rechazó cualquier casteo `await res.json() as T` en el cliente; `pedirJson` parsea el cuerpo como `unknown` y lo valida con esquemas Zod compartidos.
  6. **Rediseño de la vista de detalle y seguimiento real de ABC:** la primera versión se sentía centrada solo en comprimir la foto del certificado y mezclaba el switch técnico `Simular fallo del servidor (500)` en el medio del flujo docente. Se reorganizó en **3 pasos claros** (Preparar → Cargar en ABC y guardar constancia → Seguimiento e historial), se movió el switch técnico al pie y se sumaron N° de trámite, motivo de observación/rechazo, resguardo del comprobante de envío e historial en SQLite.

---

## Manual de usuario

Para ver la guía paso a paso pensada para docentes (sin términos técnicos y con capturas reales de la aplicación), consultá [MANUAL.md](MANUAL.md).
