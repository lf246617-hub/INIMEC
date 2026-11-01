# Ejecución e instalación 1.8.0

## Equipo local / XAMPP

Requisitos: Node.js 24, npm y MariaDB iniciado. El código se ejecuta desde la
carpeta con package.json; no necesita Apache ni estar en htdocs.

1. Respaldar la base y aplicar la migración 1.8.0 descrita en
   [Cambios 1.8.0](CAMBIOS_1_8_0.md), sobre una instalación 1.7.x.
2. Conservar el `.env` local. Para una instalación nueva copiar `.env.example` y
   definir host, puerto, base, usuario y contraseña del servicio MariaDB. Crear esa
   cuenta con permisos SELECT, INSERT, UPDATE y DELETE sobre la base; la migración
   se ejecuta separadamente con una cuenta autorizada para DDL. No se crea una
   cuenta MySQL automáticamente.
3. Ejecutar desde CMD o PowerShell:

```powershell
npm ci
npm run install:electron
npm run crear-admin
npm start
```

El ADMIN de INIMEC es una cuenta de aplicación, distinta del usuario de conexión
MariaDB. `crear-admin` se ejecuta solo para inicializar, no cada vez que se abre
el programa. Nunca escribir la contraseña como argumento del comando.

## API centralizada y Synology

Para varias computadoras se debe usar la API; así las credenciales MariaDB no
se distribuyen a los trabajadores. La conexión directa desde Electron se conserva
para instalaciones locales controladas, no como aislamiento de seguridad ante un
usuario que puede modificar el ejecutable o leer la configuración de su equipo.

En el servidor con Node 24 (NAS compatible, contenedor o servidor dedicado):

1. Instalar el proyecto y dependencias. Configurar variables INIMEC_DB_* solo en
   el entorno del servidor o en su `.env` protegido. MariaDB puede estar en el NAS.
2. Aplicar la migración sobre un respaldo de ensayo, y ejecutar `npm run crear-admin`
   con acceso al servidor MariaDB definitivo una vez verificada la actualización.
3. Ejecutar `npm run start:api`. Por defecto escucha en 127.0.0.1:8080.
4. Configurar manualmente un proxy inverso HTTPS con certificado válido hacia ese
   puerto. Si la API está en un contenedor, ajustar INIMEC_API_BIND según la red
   privada del contenedor, sin publicar MariaDB ni la API HTTP en Internet.
5. Configurar el servicio para reinicio supervisado por el sistema o contenedor.
   No registrar el encabezado Authorization ni cuerpos de login en el proxy.

En **cada cliente Windows**, el archivo `.env` necesita únicamente:

```ini
INIMEC_API_URL=https://inimec.empresa.example
```

No colocar INIMEC_DB_PASSWORD en los clientes empresariales. La API exige sesión
y permiso por operación. No hay fallback a MariaDB local ni autenticación offline.
Si MariaDB requiere TLS, configurar INIMEC_DB_TLS_CA en el servidor con la ruta a
su CA; la verificación del certificado permanece activa.

Configurar los tiempos en el servidor:

```ini
INIMEC_SESSION_MAX_HOURS=8
INIMEC_SESSION_IDLE_MINUTES=30
```

No se ejecutan cambios de firewall, usuarios, certificados ni servicios de
Synology desde INIMEC. Configuración → Probar conexión verifica la conexión ya
configurada; para cambiar servidor hay que editar la configuración externa y
reiniciar la aplicación o servicio.

## Instalador Windows

En Windows con Node 24 y el repositorio:

```powershell
npm ci
npm run install:electron
npm run test:electron-session
npm run validate
npm run dist:win
```

La validación UI necesita Chromium según `tests/README.md`. El instalador se
escribe en `dist/INIMEC-Reportes-1.8.0-Setup.exe`. También puede generarse mediante
GitHub → Actions → Instalador Windows; descargar el artefacto del trabajo exitoso.
La configuración crea acceso directo del escritorio y permite elegir la carpeta.

No hay certificado de firma digital configurado: Windows puede mostrar editor
no verificado. Firmar una distribución empresarial requiere un certificado de la
organización; no se inventó ni incorporó una identidad de firma.

Después de instalar, configurar el `.env` externo en
`%APPDATA%\reportes-b31-3\.env`, antes de iniciar sesión. Las actualizaciones
no deben copiar ni distribuir `session.enc`; pertenece al usuario de Windows y al
equipo. Los secretos no se empaquetan con Electron Builder.

## Recursos de marca

Cuando esté disponible el PNG original adjunto como archivo:

```powershell
npm run build:icons -- "C:\ruta\INIMEC-original.png"
npm run dist:win
```

El generador conserva proporciones y colores, usa relleno transparente en los
marcos y crea PNG/ICO. No redibuja la marca. El recurso vigente en esta entrega es
el logo que ya estaba en la plantilla, pendiente de sustituir por el archivo
oficial exacto del mensaje. El logotipo Perenco y el archivo PLANTILLA.xlsx no se
modifican.

## Verificación de aceptación

Probar sobre una copia de la base: ADMIN inicial, segundo intento de crear-admin
rechazado, creación de CAPTURISTA/LECTURA, contraseña temporal, cierre/reapertura,
expiración, cambio de rol en sesión, revocación de un equipo y desactivación.
Después, abrir/guardar/reabrir un reporte anterior, filtrar y generar Excel.

`npm run test:auth-db` solo actúa si se proporciona INIMEC_TEST_DB_PORT; crea bases
nuevas con nombre aleatorio `inimec_auth_test_*` en un servidor de ensayo local.
Nunca ejecutarlo contra la instancia productiva. `npm run test:electron-session`
usa un directorio temporal y el almacén seguro nativo, con backend simulado; es
una prueba de persistencia del cliente, distinta de la integración MariaDB.
