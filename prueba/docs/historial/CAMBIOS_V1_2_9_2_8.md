# Versión 1.2.9.2.8 — Guardar y continuar

- Se corrigió `formObject`: usa `FormData` solamente para elementos `<form>`; lee controles nombrados dentro de contenedores `<div>` para datos de equipo y operación.
- Se añadió `resetFields` para reiniciar correctamente los bloques de equipo y operación al crear un reporte nuevo, conservando sus valores iniciales.
- Se agregó `tests/form-data.test.js`, que valida las lecturas y los reinicios de ambos tipos de contenedor.
- Sin cambios en SQL, reglas de cálculo, catálogo o configuración de MariaDB.
