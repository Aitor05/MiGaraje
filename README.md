# Mi Coche – historial de arreglos

Aplicación PWA estática para llevar el historial de mantenimiento de uno o varios vehículos. No tiene cuentas, backend ni sincronización en la nube. Los vehículos, fotos y registros se guardan en el almacenamiento local del navegador.

## Publicar en GitHub Pages

1. Crea un repositorio en GitHub.
2. Sube el contenido de esta carpeta a la raíz del repositorio (no la carpeta contenedora).
3. Abre **Settings → Pages**.
4. En **Build and deployment**, selecciona **Deploy from a branch**.
5. Elige la rama `main` y la carpeta `/ (root)`, y guarda.
6. Espera a que GitHub Pages publique la URL HTTPS.

Las rutas son relativas, así que funciona en `usuario.github.io/repositorio/`.

## Instalar en el móvil

- Android: abre la URL con Chrome → menú ⋮ → **Instalar aplicación** o **Añadir a pantalla de inicio**.
- iPhone: abre la URL con Safari → Compartir → **Añadir a pantalla de inicio**.

Abre la web una primera vez con conexión para que el navegador almacene los archivos. Después, la interfaz funciona sin cobertura.

## Copias y cambio de móvil

En el botón ⇧ puedes exportar todos los vehículos, sus fotos y todos sus registros a un archivo JSON. Guarda ese archivo fuera del teléfono. En el móvil nuevo instala la aplicación y selecciona **Importar copia**. Los vehículos y registros se combinan con los que ya existan.

Los datos no se envían a GitHub ni a ningún servidor. Si borras los datos del navegador o desinstalas/limpias el almacenamiento de la aplicación, podrías perder el historial local. GitHub Pages solo aloja los archivos de la aplicación; no sincroniza los registros.

## Datos de la primera versión

La aplicación conserva los registros de versiones anteriores. Si encuentra registros antiguos sin vehículo asociado, crea una ficha «Mi Ford Focus» para mantenerlos agrupados. En instalaciones nuevas no añade vehículos ni registros de demostración: podrás crear tus propias fichas desde el inicio.

## Varios vehículos y fotografías

Desde **Gestionar** puedes añadir tantos vehículos como quieras, editar sus datos, elegir una foto y cambiar de vehículo activo. Cada vehículo mantiene un historial independiente. Las fotos se reducen automáticamente antes de guardarse para limitar el espacio utilizado. Al eliminar un vehículo también se eliminan sus registros.

## Privacidad y almacenamiento

Los datos permanecen en el almacenamiento local del navegador de ese dispositivo. No se suben a GitHub Pages ni a ningún servidor. Si borras los datos del navegador, puedes perderlos: exporta copias periódicamente. Las fotografías también se incluyen en el JSON de copia de seguridad.
