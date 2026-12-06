# DON

Envoltorio para instalar **DON** en el teléfono como aplicación.

DON es un registro diario del ciclo —método de Creighton y método sintotérmico,
cada uno por su lado— hecho para juntar información, no para decidir nada.
La app vive en Google Apps Script y los datos, en una planilla privada de Google
Sheets. Acá no hay ni un dato: solo la página que la abre a pantalla completa,
el manifiesto y los íconos, que es lo único que Chrome necesita para ofrecer
"Instalar aplicación".

El acceso a los datos está protegido por una clave de pareja que vive del lado
del servidor, con bloqueo tras seis intentos fallidos.
