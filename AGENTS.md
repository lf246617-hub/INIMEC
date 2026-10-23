# Guía de trabajo

- Usar el checkout actual. Cada tarea cloud ya está aislada; no crear un worktree
  salvo petición explícita del usuario.
- Leer README.md, docs/ARQUITECTURA.md y docs/SEGURIDAD_DATOS.md antes de trabajar.
- Usar Node 24 y `npm ci`; conservar el lockfile sincronizado con package.json.
- Editar vistas en `src/render/views/sections/` o shell.html. El index.html se genera.
- Mantener el orden de scripts en `src/render/js/manifest.json`: datos, dominio,
  controladores. El motor de dominio no accede al DOM, IPC o base de datos.
- No cambiar fórmulas, unidades, catálogos técnicos o criterios de dictamen como
  parte de un ajuste visual. Añadir y ejecutar casos de regresión si se modifican.
- No importar SQL ni ejecutar migraciones sobre bases existentes. Los SQL originales
  incluyen operaciones destructivas. Para cualquier cambio de esquema se requiere
  motivo concreto, respaldo y aviso al usuario antes de ejecutarlo.
- No versionar credenciales, archivos .env, node_modules, cachés, respaldos ni salidas.
- Validar con `npm run validate`. Las pruebas UI usan API simulada; distinguirlas
  de pruebas integrales con MySQL. Nunca presentar un mock como prueba de persistencia.
