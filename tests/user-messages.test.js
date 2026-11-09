const {test}=require('node:test');
const assert=require('node:assert/strict');
const {userMessage}=require('../src/render/js/ui/messages');

test('Avisos presentan instrucciones claras sin IPC, variables internas o tipos',()=>{
  assert.equal(userMessage(new Error("Error invoking remote method 'auth:login': Error: LOGIN_FAILED: Usuario o contraseña incorrectos.")),'Usuario o contraseña incorrectos.');
  for(const detail of ['Falta un valor numérico válido para value.','kgToPsi: Falta un valor numérico válido para value.','TypeError: Cannot read properties of undefined','El resultado no es un número finito (revisa dominio y magnitud).']) {
    const message=userMessage(detail);
    assert.doesNotMatch(message,/value|TypeError|undefined|finito|numérico|kgToPsi/);
    assert(message.length>0);
  }
  assert.match(userMessage('tb: División entre cero.'),/divisor igual a cero/);
  assert.equal(userMessage('El número de reporte es obligatorio.'),'El número de reporte es obligatorio.');
  assert.match(userMessage('EACCES: denied C:\\archivo.xlsx'),/cierra el archivo/);
});
