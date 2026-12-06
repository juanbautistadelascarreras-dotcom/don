/**
 * DON · registro del ciclo
 * Apps Script + Google Sheets. Una sola página compartida, con clave de pareja.
 *
 * Instalación: ver la guía. En resumen:
 *   1. script.google.com → Proyecto nuevo
 *   2. Pegar este archivo en Codigo.gs y crear un archivo HTML llamado Index
 *   3. Implementar → Nueva implementación → Aplicación web
 *      Ejecutar como: Yo    ·    Quién tiene acceso: Cualquier persona
 *   4. Abrir el enlace, crear la clave de cuatro números y agregarlo a la pantalla de inicio
 */

var P = PropertiesService.getScriptProperties();

/* ---------- La página ---------- */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('DON')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ---------- Clave ---------- */
function hash_(pin) {
  var sal = P.getProperty('SAL');
  if (!sal) { sal = Utilities.getUuid(); P.setProperty('SAL', sal); }
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(pin) + '·' + sal);
  return Utilities.base64Encode(b);
}
function valido_(token) {
  var h = P.getProperty('PIN');
  return !!h && token === h;
}
function apiSetPin(pin) {
  if (P.getProperty('PIN')) return { ok: false };           // ya existe: nadie la cambia desde la app
  if (!/^\d{4}$/.test(String(pin))) return { ok: false };
  var h = hash_(pin);
  P.setProperty('PIN', h);
  getSS_();                                                  // crea la planilla en el primer uso
  return { ok: true, token: h };
}
function apiLogin(pin) {
  // Freno contra la fuerza bruta: seis intentos fallidos y la puerta se cierra quince minutos.
  // Sin esto, cuatro dígitos son diez mil combinaciones que una máquina prueba en minutos.
  var c = CacheService.getScriptCache(), k = 'fallos';
  var n = Number(c.get(k) || 0);
  if (n >= 6) return { ok: false, bloqueado: true };
  var h = hash_(pin);
  if (valido_(h)) { c.remove(k); return { ok: true, token: h }; }
  c.put(k, String(n + 1), 900);
  return { ok: false, restan: 6 - (n + 1) };
}

/* ---------- La planilla ---------- */
var COL = ['fecha','sangrado','sensacion','aspecto','temperatura','hora','alterado','pico','dia1','nota','cargado_por','actualizado'];

function getSS_() {
  var id = P.getProperty('SS');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) {} }
  var ss = SpreadsheetApp.create('DON · registro del ciclo');
  P.setProperty('SS', ss.getId());
  var h = ss.getSheets()[0].setName('Dias');
  h.appendRow(COL);
  h.setFrozenRows(1);
  h.getRange(1, 1, 1, COL.length).setFontWeight('bold');
  hoja_(ss, 'Resumen'); hoja_(ss, 'Ciclos'); hoja_(ss, 'Leyenda');
  var l = ss.getSheetByName('Leyenda');
  l.getRange(1, 1, 12, 2).setValues([
    ['DON · cómo leer esta planilla', ''],
    ['', ''],
    ['sangrado', '0 ninguno · 1 manchado · 2 leve · 3 moderado · 4 abundante'],
    ['sensacion', '0 seca · 1 húmeda · 2 resbalosa'],
    ['aspecto', '0 no se ve · 1 pegajoso · 2 cremoso · 3 transparente y elástico'],
    ['fertilidad', '0 a 3, resume lo observado ese día. Solo describe: no decide nada'],
    ['temperatura', 'grados Celsius, al despertar, antes de levantarse'],
    ['alterado', '1 si ese día hubo algo que altera el dato (dormí mal, fiebre, viaje, alcohol)'],
    ['dia_pico', '1 en el último día de la observación más fértil del ciclo'],
    ['', ''],
    ['Aviso', 'Registro personal hecho con una app propia. Las reglas de Creighton y del método'],
    ['', 'sintotérmico se aprenden con una instructora certificada; acá solo hay observaciones.']
  ]);
  l.setColumnWidth(1, 120); l.setColumnWidth(2, 520);
  l.getRange('A1').setFontWeight('bold');
  return ss;
}
function hoja_(ss, nombre) {
  return ss.getSheetByName(nombre) || ss.insertSheet(nombre);
}

/* ---------- Leer y escribir ---------- */
function apiBootstrap(token) {
  if (!P.getProperty('PIN')) return { ok: false, sinPin: true };
  if (!valido_(token)) return { ok: false };
  var ss = getSS_(), h = ss.getSheetByName('Dias');
  var dias = {};
  if (h.getLastRow() > 1) {
    h.getRange(2, 1, h.getLastRow() - 1, COL.length).getValues().forEach(function (r) {
      var f = fecha_(r[0]);
      if (!f) return;
      dias[f] = {
        f: f, sang: num_(r[1]), sens: num_(r[2]), asp: num_(r[3]),
        t: r[4] === '' || r[4] === null ? null : Number(r[4]),
        th: r[5] ? String(r[5]) : '', alt: r[6] == 1, pico: r[7] == 1, d1: r[8] == 1,
        nota: r[9] ? String(r[9]) : '', por: r[10] ? String(r[10]) : ''
      };
    });
  }
  return { ok: true, dias: dias, url: ss.getUrl() };
}
function num_(v) { return v === '' || v === null ? 0 : Number(v); }
function fecha_(v) {
  if (!v) return '';
  if (v instanceof Date) return Utilities.formatDate(v, 'GMT-3', 'yyyy-MM-dd');
  var s = String(v).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

/* Los dos teléfonos escriben en la misma planilla. Sin candado, dos guardados
   simultáneos se pisan: cada uno borra la hoja Resumen entera y la reescribe. */
function conCandado_(fn) {
  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (e) { return { ok: false, ocupado: true }; }
  try { return fn(); } finally { lock.releaseLock(); }
}

function apiSaveDay(token, d, resumen) {
  if (!valido_(token)) return { ok: false };
  return conCandado_(function () {
    var ss = getSS_(), h = ss.getSheetByName('Dias');
    var fila = [d.f, d.sang, d.sens, d.asp, d.t === null ? '' : d.t, d.th || '',
                d.alt ? 1 : 0, d.pico ? 1 : 0, d.d1 ? 1 : 0, d.nota || '', d.por || '', new Date()];
    var n = buscar_(h, d.f);
    if (n) h.getRange(n, 1, 1, COL.length).setValues([fila]);
    else { h.appendRow(fila); ordenar_(h); }
    if (resumen) escribirResumen_(ss, resumen);
    return { ok: true };
  });
}
function apiDeleteDay(token, f, resumen) {
  if (!valido_(token)) return { ok: false };
  return conCandado_(function () {
    var ss = getSS_(), h = ss.getSheetByName('Dias');
    var n = buscar_(h, f);
    if (n) h.deleteRow(n);
    if (resumen) escribirResumen_(ss, resumen);
    return { ok: true };
  });
}
function buscar_(h, f) {
  if (h.getLastRow() < 2) return 0;
  var c = h.getRange(2, 1, h.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < c.length; i++) if (fecha_(c[i][0]) === f) return i + 2;
  return 0;
}
function ordenar_(h) {
  if (h.getLastRow() > 2) h.getRange(2, 1, h.getLastRow() - 1, COL.length).sort({ column: 1, ascending: true });
}

function escribirResumen_(ss, r) {
  var a = hoja_(ss, 'Resumen');
  a.clear();
  var cab = ['fecha','ciclo','dia_del_ciclo','sangrado','sensacion','aspecto','fertilidad',
             'temperatura_C','hora','alterado','dia_pico','nota','cargado_por'];
  a.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold');
  if (r.dias && r.dias.length) a.getRange(2, 1, r.dias.length, cab.length).setValues(r.dias);
  a.setFrozenRows(1);

  var b = hoja_(ss, 'Ciclos');
  b.clear();
  var cab2 = ['ciclo','inicio','fin','duracion_dias','dia_pico_del_ciclo','dias_del_pico_a_la_menstruacion','dias_registrados'];
  b.getRange(1, 1, 1, cab2.length).setValues([cab2]).setFontWeight('bold');
  if (r.ciclos && r.ciclos.length) b.getRange(2, 1, r.ciclos.length, cab2.length).setValues(r.ciclos);
  b.setFrozenRows(1);
}

function apiSheetUrl(token) { return valido_(token) ? getSS_().getUrl() : ''; }
