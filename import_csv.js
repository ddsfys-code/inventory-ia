const fs = require('fs');
const csv = require('csv-parse');
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function importFile(pathFile) {
  const content = fs.readFileSync(pathFile);
  csv.parse(content, { columns: true, trim: true }, async (err, records) => {
    if (err) throw err;
    console.log(`Se encontraron ${records.length} filas`);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const row of records) {
        const codigo = row['barra'] || row['codigo'] || row['code'] || '';
        const referencia = row['referencia'] || '';
        const nombre = row['nombre'] || row['descripcion'] || '';
        const marca = row['marca'] || '';
        const categoria = row['categoria_nombre'] || row['categoria'] || '';
        const precioRaw = row['precio'] || '0';
        const precio = parseFloat(String(precioRaw).replace(',','.')) || 0;
        const stock = parseInt(row['stock'] || '0', 10) || 0;

        await client.query(`
          INSERT INTO products (codigo, referencia, nombre, marca, categoria, precio, stock)
          VALUES ($1,$2,$3,$4,$5,$6,$7)
          ON CONFLICT (codigo) DO UPDATE SET referencia=EXCLUDED.referencia, nombre=EXCLUDED.nombre, marca=EXCLUDED.marca, categoria=EXCLUDED.categoria, precio=EXCLUDED.precio, stock=EXCLUDED.stock, updated_at=now()
        `, [codigo, referencia, nombre, marca, categoria, precio, stock]);
      }
      await client.query('COMMIT');
      console.log('Import terminado');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
      process.exit(0);
    }
  });
}

const pathArg = process.argv[2] || 'productos_ejemplo.csv';
if (!pathArg) {
  console.error('Pasa el archivo CSV como argumento');
  process.exit(1);
}
importFile(pathArg).catch(e=>{console.error(e); process.exit(1)});
