# Manual de Usuario — DocenteAlDía

Bienvenido/a a **DocenteAlDía**, la herramienta pensada para ayudarte a preparar y seguir tus licencias docentes de la Provincia de Buenos Aires antes y después de cargarlas en el portal **ABC**.

---

## ¿Para qué sirve DocenteAlDía?

Cuando necesitás pedir una licencia (por enfermedad propia, cuidado de familiar, examen o asunto particular), el portal ABC exige cumplir un **plazo de carga** (24, 48 o 72 horas según el tipo), tener la **documentación completa** y adjuntar certificados que **pesen menos de 2 MB**.

Con **DocenteAlDía** podés:
- Tener todas tus licencias ordenadas en un solo lugar, con su estado actual y el plazo restante para cargarlas en ABC.
- Ver una lista de requisitos (checklist) adaptada al tipo de licencia que elegiste.
- Comprimir automáticamente una foto de tu certificado médico desde el navegador para que pese menos de 2 MB y quede lista para subir a ABC.
- Editar los datos de una licencia, filtrar por estado y buscar por escuela u observaciones.

---

## Cómo entrar a la aplicación

1. Abrí el sistema siguiendo las instrucciones de instalación del archivo `README.md` (`npm run dev`).
2. Ingresá desde tu navegador a: **`http://localhost:5173`**
3. En esta versión inicial no necesitás usuario ni contraseña: vas a entrar directamente con la sesión de prueba activa (**Docente: María Laura Gómez · DNI 32.458.910**) y vas a ver 7 licencias cargadas de ejemplo para explorar la aplicación desde el primer momento.

---

## Paso a paso de las funciones principales

### 1. Ver tus licencias, buscar y filtrar

Al entrar a **DocenteAlDía** ves la pantalla **Mis licencias docentes**:

![Pantalla principal con listado de licencias, filtros y plazos ABC](docs/capturas/01-listado-principal.png)

Desde acá podés:
- **Revisar el plazo de carga en ABC** de cada licencia (`En término`, `Próximo a vencer`, `Vencido` o `Plazo cumplido`).
- **Buscar** escribiendo en el cuadro **Buscar licencia** (podés escribir el nombre de la escuela, parte de tus observaciones o el tipo de licencia).
- **Filtrar por estado** usando el menú **Estado** (`Todos los estados`, `En preparación`, `Lista para subir a ABC`, `Cargada en ABC`, `Aprobada`, `Observada` o `Rechazada`).
- **Cambiar de página** con los botones **Anterior** y **Siguiente** al pie de la tabla.
- **Limpiar filtros** haciendo clic en el botón **Limpiar filtros** para volver a ver toda la lista.
- También podés copiar la dirección del navegador (URL) después de filtrar para guardarla o volver atrás con la flecha del navegador.

---

### 2. Cargar una nueva licencia

1. En la pantalla principal, hacé clic en el botón **Nueva licencia**.
2. Completá los campos del formulario:
   - **Escuela / Establecimiento:** por ejemplo, `E.E.S. N° 99 - Tandil`.
   - **Tipo de licencia:** elegí entre *Médica propia*, *Atención de familiar enfermo*, *Examen o pre-examen* o *Causas particulares / administrativa*. Debajo del selector vas a ver el encuadre del estatuto y el plazo de carga en horas.
   - **Fecha de inicio** y **Fecha de fin**.
   - **Observaciones (opcional):** anotaciones útiles como curso, turno o aclaraciones.
3. Hacé clic en **Guardar licencia**.

![Formulario para cargar una nueva licencia docente](docs/capturas/02-formulario-nueva-licencia.png)

Si algún dato falta o es incorrecto (por ejemplo, si la fecha de fin es anterior a la de inicio), el formulario te lo va a avisar en rojo debajo del campo correspondiente y va a llevar el cursor directo a ese campo para que lo corrijas.

---

### 3. Completar el checklist, cambiar el estado y preparar el certificado para ABC

Al guardar una licencia nueva (o al hacer clic en **Ver detalle** en cualquier fila del listado), entrás al detalle de esa licencia:

![Detalle de licencia con selector de estado, checklist y certificado comprimido para ABC](docs/capturas/03-detalle-checklist-y-certificado.png)

En esta pantalla podés hacer cuatro acciones:

1. **Editar los datos principales:** hacé clic en **Editar datos** arriba a la derecha si necesitás corregir la escuela, el tipo de licencia, las fechas o las observaciones.
2. **Actualizar el estado del trámite en ABC:** en **Estado del trámite en ABC**, elegí el estado actual en la lista desplegable **Estado actual** (por ejemplo, pasar de *En preparación* a *Lista para subir a ABC* o *Cargada en ABC*).
3. **Marcar los requisitos del checklist:** en **Checklist previo para portal ABC**, tildá cada casilla a medida que verificás la firma, el sello, el DNI o la constancia. El sistema guarda cada tilde al instante.
4. **Comprimir y descargar el certificado para ABC:**
   - En **Certificado para portal ABC**, hacé clic en **Seleccionar foto o certificado**.
   - Elegí una foto de tu certificado (`JPG`, `PNG` o `WebP`) o un archivo `PDF` de menos de 2 MB.
   - Si es una foto, **DocenteAlDía** la comprime automáticamente en tu navegador hasta dejarla por debajo de **2 MB**, te muestra cuánto peso ahorraste y habilita el botón **Descargar certificado listo para ABC** para que la bajes y la subas al portal oficial.

---

### 4. Qué pasa si hay un problema de conexión o falla el servidor

Si marcás un requisito del checklist o cambiás el estado y ocurre un problema momentáneo en el servidor, la aplicación **no te deja con datos falsos**: vuelve automáticamente al estado anterior y te muestra un aviso claro en rojo para que sepas que ese cambio no se guardó.

Si querés probar este comportamiento a propósito, podés tildar la casilla de prueba **`Simular fallo del servidor (500)`** dentro del detalle y luego intentar marcar un ítem del checklist:

![Aviso de error y reversión automática ante fallo simulado del servidor](docs/capturas/04-reversion-optimista-aviso.png)

> Recordá destildar **`Simular fallo del servidor (500)`** cuando termines la prueba para seguir guardando tus cambios normalmente.

---

## Uso solo con teclado

Podés usar toda la aplicación sin mouse:
- Presioná **`Tab`** para avanzar entre botones, enlaces y campos (y **`Shift + Tab`** para retroceder). El elemento seleccionado siempre muestra un contorno visible de alto contraste.
- Presioná **`Enter`** para abrir enlaces o enviar formularios, y **`Espacio`** para marcar o desmarcar las casillas del checklist.

---

## Errores comunes y qué hacer

| Mensaje o situación que ves en pantalla | Qué significa | Qué hacer para resolverlo |
| --- | --- | --- |
| **«La escuela debe tener al menos 3 caracteres»** | El nombre del establecimiento es muy corto o quedó vacío. | Escribí el nombre completo de la escuela (al menos 3 caracteres) y volvé a guardar. |
| **«La fecha de fin no puede ser anterior a la fecha de inicio»** | Pusiste una fecha de finalización más vieja que la de inicio. | Corregí la **Fecha de inicio** o la **Fecha de fin** para que el período sea válido. |
| **«El PDF supera los 2 MB permitidos por ABC...»** | Elegiste un archivo PDF demasiado pesado para el portal ABC. | Sacale una foto al certificado (JPG, PNG o WebP) y subila: **DocenteAlDía** la comprime automáticamente por debajo de 2 MB. |
| **«Formato no compatible. Usá una imagen JPG, PNG, WebP o un PDF menor a 2 MB.»** | Elegiste un archivo de otro tipo (por ejemplo, un documento Word). | Convertí o guardá el certificado como foto JPG/PNG/WebP o como PDF menor a 2 MB e intentalo de nuevo. |
| **«No pudimos guardar el cambio en el requisito. Volvimos al estado anterior.»** | Falló la comunicación con el servidor al marcar o desmarcar una casilla del checklist. | Verificá que no esté tildada la casilla **Simular fallo del servidor (500)** y que la aplicación esté encendida; luego volvé a marcar la casilla. |
| **«Ocurrió un problema al cargar» + botón Reintentar** | No se pudo cargar el listado o el detalle desde el servidor (por ejemplo, si el backend se detuvo o si la dirección tiene `?simularError=true`). | Quitá `?simularError=true` de la dirección si está presente, verificá que `npm run dev` siga corriendo y hacé clic en **Reintentar**. |
| **«No hay resultados para los filtros seleccionados»** | No hay licencias que coincidan con la búsqueda o el estado elegido. | Hacé clic en **Limpiar filtros** para volver a ver todas tus licencias. |
