# inventory-ia

Sistema de inventario sencillo con búsqueda por palabras, filtro de stock, carrito en navegador y presupuestos imprimibles.

Instrucciones rápidas:

1. Crea una base de datos PostgreSQL y ejecuta la migración `000_init.sql`.
2. Crea un archivo `.env` con `DATABASE_URL=postgres://user:pass@host:5432/dbname`.
3. Instala dependencias: `npm install`.
4. Importa productos de prueba: `npm run import-csv` (usa el archivo `productos_ejemplo.csv`).
5. Inicia el servidor: `npm start`.
6. Abre `http://localhost:4000`.

Archivos clave:
- `app.js` - servidor Express con API y entrega de archivos públicos.
- `import_csv.js` - script para importar CSV (usa encabezado en la primera fila).
- `productos_ejemplo.csv` - 100 productos de ejemplo.
- `000_init.sql` - migración SQL para crear tablas.

Notas:
- La búsqueda en `/api/products?q=` divide las palabras y aplica AND entre ellas; cada palabra se busca en `codigo`, `referencia`, `nombre`, `marca` y `categoria`.
- Paginación server-side: 50 resultados por página.
- El carrito vive en `localStorage` y puede guardarse como presupuesto (se crea un comprobante con formato `X-00000001`).

Licencia: MIT
