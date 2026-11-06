# INIMEC Prueba Local — sin login

Copia independiente de INIMEC 1.8.5 para ensayos con MariaDB en la misma computadora.
Abre Inicio sin usuarios, contraseñas ni sesiones de INIMEC. Conserva reportes,
firmantes, cálculos, filtros, temas y Excel. Quien abra esta variante puede editar
los datos de ensayo. La contraseña de MariaDB sigue siendo necesaria.

La aplicación principal, sus credenciales y su instalador no se modifican.
Esta copia tiene appId, acceso directo, nombre de instalador y userData propios.
Solo admite loopback (127.0.0.1, localhost o ::1), rechaza API remota y el nombre
original reportes_b31_3. Usar una base de ensayo, nunca datos de producción.
No asigna usuarios ficticios a los reportes: los nuevos tienen autor nulo;
la autoría de reportes importados se conserva. La app no crea ni migra bases.

## Preparar Windows para desarrollar y empaquetar

Instala Node.js 24 LTS y XAMPP (MariaDB/MySQL). Inicia MySQL desde XAMPP.
En phpMyAdmin, desde la página del servidor importa database/instalacion_prueba.sql
para crear una base nueva reportes_b31_3_prueba. No crearla antes: el script ya
contiene CREATE DATABASE y un reporte de demostración. Si existe, conserva su contenido; no vuelvas a importar
la instalación. No usar los SQL históricos con DROP DATABASE.

En la pestaña SQL de phpMyAdmin, con una cuenta administradora de MariaDB,
crea una cuenta para los datos. Sustituye TU_CLAVE_LOCAL por una clave elegida:

```sql
CREATE USER 'inimec_prueba'@'localhost' IDENTIFIED BY 'TU_CLAVE_LOCAL';
GRANT SELECT, INSERT, UPDATE, DELETE ON reportes_b31_3_prueba.*
TO 'inimec_prueba'@'localhost';
```

Desde PowerShell, dentro de esta carpeta prueba (donde está su package.json):

```powershell
npm ci
Copy-Item .env.example .env
notepad .env
npm start
```

Configura .env con el usuario, la contraseña elegida, puerto local de XAMPP y
base reportes_b31_3_prueba. No se necesita npm run crear-admin. Si usas otro
puerto de XAMPP, cambia INIMEC_DB_PORT. No subir .env al repositorio.

```dotenv
INIMEC_DB_HOST=127.0.0.1
INIMEC_DB_PORT=3306
INIMEC_DB_USER=inimec_prueba
INIMEC_DB_PASSWORD="TU_CLAVE_LOCAL"
INIMEC_DB_NAME=reportes_b31_3_prueba
```

## Crear el instalador Windows x64

Desde prueba, con conexión a Internet para descargar Electron y herramientas:

```powershell
npm run dist:win
```

Resultado: dist/INIMEC-Prueba-Local-1.8.5-prueba.0-Setup.exe.
La configuración mantiene NSIS, selección de directorio y acceso directo propio.
No se firma digitalmente automáticamente. El instalador incluye Electron/Node
para ejecutar la app: el equipo de destino no necesita instalar Node.js.
No incluye ni instala MariaDB, datos de reportes o contraseñas.

## Instalar en otra computadora

1. Copiar el Setup.exe, database/instalacion_prueba.sql y .env.example.
2. Instalar XAMPP en el destino e iniciar MySQL. Importar instalacion_prueba.sql
   en phpMyAdmin para una base nueva y crear el usuario con el SQL anterior.
   Los pasos no requieren conexión con la computadora original.
3. Ejecutar Setup.exe e instalar INIMEC Prueba Local.
4. Crear la configuración del ejecutable instalado en PowerShell. Ejecutar desde
   la carpeta donde se copió .env.example; no sobrescribir un .env ya configurado:

```powershell
New-Item -ItemType Directory -Force "$env:APPDATA\inimec-prueba-local"
Copy-Item .env.example "$env:APPDATA\inimec-prueba-local\.env"
notepad "$env:APPDATA\inimec-prueba-local\.env"
```

5. Poner los datos de MariaDB **de esa computadora**, como en el ejemplo anterior.
   Cerrar y volver a abrir la app cuando se modifique .env. En Configuración,
   Probar conexión debe mostrar la base local.
6. Crear, guardar y reabrir un reporte y generar su Excel para comprobar el equipo.

Para trasladar reportes ya existentes, exporta una copia de la base de ensayo
con phpMyAdmin e impórtala en una base vacía del destino, en lugar de la instalación
inicial. Revisa que CREATE/USE apunten al nombre de ensayo y respalda antes de
importar. El instalador no transfiere registros ni crea usuarios de MariaDB.

## Validación

`npm run validate` comprueba sintaxis, 90 pruebas Node (incluida paridad numérica
con el cálculo original) y una prueba UI específica sin login. La prueba UI usa
IPC simulado, no demuestra persistencia real. Las fórmulas y PLANTILLA.xlsx se
conservan byte por byte respecto a la versión principal 1.8.5.

Esta entrega se comprobó en Linux; no se generó ni ejecutó un instalador Windows.
Los documentos históricos de docs describen la aplicación principal; para instalar
esta variante utilizar exclusivamente este README.
