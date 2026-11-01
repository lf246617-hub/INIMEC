# Versión 1.8.2 — Diagnóstico del envío de invitaciones

El mensaje genérico de envío ocultaba el error SMTP original. Ahora se informa
una categoría y una acción concreta para autenticación rechazada, requisito de
contraseña de aplicación, DNS, conexión, TLS/certificado, dirección rechazada o
rechazo temporal del proveedor. Las respuestas originales, contraseñas y códigos
de invitación no se imprimen ni se devuelven a la interfaz.

Se valida la combinación puerto/modo antes de conectar. Para Gmail se eliminan
los espacios de presentación de la contraseña de aplicación. Se mantiene TLS
obligatorio y la verificación de certificados.

## Actualizar y comprobar

1. Descarga el código 1.8.2, conserva tu `.env` y cierra INIMEC.
2. En CMD/PowerShell, desde la carpeta con `package.json`, ejecuta:

```powershell
npm ci
npm run probar-correo
```

El comando carga el `.env` del proyecto y las variables de entorno del proceso;
estas últimas tienen prioridad. Comprueba conexión, TLS y autenticación. **No
envía mensajes, no crea usuarios y no accede a MariaDB.** En modo API se ejecuta
en el servidor que contiene las variables SMTP, no en un cliente sin ellas.

El éxito de esta comprobación no garantiza que el servidor acepte un destinatario
o un mensaje: eso se comprueba durante el envío. Si el diagnóstico termina bien,
abre INIMEC con `npm start` y usa **Reenviar invitación** en la cuenta pendiente.
Un intento de envío fallido ya puede haber creado esa cuenta; no la registres
otra vez con el mismo usuario.

## Interpretar el diagnóstico

| Código | Acción |
| --- | --- |
| `SMTP_AUTH` | Comprueba que INIMEC_SMTP_USER sea la cuenta que generó la contraseña de aplicación de INIMEC_SMTP_PASSWORD. Si fue revocada, genera otra y reinicia INIMEC o la API. |
| `SMTP_APP_PASSWORD` | Autoriza acceso SMTP según el proveedor. En Gmail, activa verificación en dos pasos y genera una contraseña de aplicación. |
| `SMTP_DNS` | Comprueba INIMEC_SMTP_HOST; para Gmail es smtp.gmail.com. Revisa DNS/conexión. |
| `SMTP_CONNECTION` | Comprueba red, puerto y las reglas de firewall del equipo y de la red. |
| `SMTP_TLS_MODE` | Usa 587 con INIMEC_SMTP_SECURE=false (STARTTLS) o 465 con true (TLS directo). |
| `SMTP_CERTIFICATE` | Revisa fecha/hora y la inspección TLS del antivirus o red con el administrador. No desactives la verificación de certificados. |
| `SMTP_TLS` | Comprueba el servidor y su soporte TLS. |
| `SMTP_ADDRESS` | Revisa el correo de destino y que INIMEC_SMTP_FROM esté autorizado para el emisor. |
| `SMTP_TEMPORARY` | Consulta límites/avisos de la cuenta y reintenta más tarde. |
| `SMTP_REJECTED` | Revisa políticas y avisos del proveedor, así como el remitente autorizado. |
| `SMTP_UNKNOWN` | Comparte el diagnóstico de probar-correo para continuar; no compartas el .env ni sus contraseñas. |

Para comprobar solo la conectividad TCP en PowerShell (no valida credenciales):

```powershell
Test-NetConnection smtp.gmail.com -Port 587
```

Si usas puerto 465, cambia el puerto de esa comprobación. No cambies de puerto
sin ajustar también INIMEC_SMTP_SECURE.

Esta actualización no requiere migración adicional sobre 1.8.1. No cambia las
tablas, las fórmulas ni los resultados de cálculo. No se enviaron correos reales
ni se verificaron las credenciales Gmail del usuario desde el entorno de trabajo;
el error concreto de su equipo se obtiene al ejecutar el diagnóstico allí.

## Archivos de esta entrega

- `src/auth/mailer.js`: configuración y diagnóstico seguro.
- `scripts/probar-correo.js`: prueba SMTP sin envío.
- `tests/mailer-diagnostics.test.js`: categorías, redacción segura y prueba sin envío.
- `package.json`, `package-lock.json`, `src/render/views/shell.html`: comando y versión.
- `README.md`, `docs/VALIDACION.md` y este historial.
