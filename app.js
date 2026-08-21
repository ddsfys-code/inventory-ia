const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const app = express();
app.use(cors());
app.use(express.json());

// Carpeta pública
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Helper: paged search (50 per page)
app.get('/api/products', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    const minStock = parseInt(req.query.minStock || '0', 10) || 0;
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const pageSize = 50;
    const offset = (page - 1) * pageSize;

    const words = q.length ? q.split(/\s+/) : [];

    const params = [];
    let whereClauses = [];

    if (words.length) {
      words.forEach((w, i) => {
        const idxBase = params.length + 1;
        const pattern = `%${w}%`;
        params.push(pattern, pattern, pattern, pattern, pattern);
        whereClauses.push(`(codigo ILIKE $${idxBase} OR referencia ILIKE $${idxBase+1} OR nombre ILIKE $${idxBase+2} OR marca ILIKE $${idxBase+3} OR categoria ILIKE $${idxBase+4})`);
      });
    }

    params.push(minStock);
    whereClauses.push(`stock >= $${params.length}`);

    const whereSQL = whereClauses.length ? 'WHERE ' + whereClauses.join(' AND ') : '';

    const sql = `
      SELECT id, codigo, referencia, nombre, marca, categoria, precio, stock,
             count(*) OVER() AS total_count
      FROM products
      ${whereSQL}
      ORDER BY nombre
      LIMIT ${pageSize} OFFSET ${offset}
    `;

    const result = await pool.query(sql, params);
    const rows = result.rows;
    const total = rows.length ? parseInt(rows[0].total_count, 10) : 0;
    const showingStart = total === 0 ? 0 : offset + 1;
    const showingEnd = Math.min(offset + pageSize, total);

    res.json({
      data: rows.map(r => ({
        id: r.id,
        codigo: r.codigo,
        referencia: r.referencia,
        nombre: r.nombre,
        marca: r.marca,
        categoria: r.categoria,
        precio: parseFloat(r.precio),
        stock: r.stock
      })),
      paging: {
        total,
        page,
        pageSize,
        showingStart,
        showingEnd
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'error interno' });
  }
});

// CRUD básicos
app.post('/api/products', async (req, res) => {
  const { codigo, referencia, nombre, marca, categoria, precio, stock } = req.body;
  try {
    const sql = `INSERT INTO products (codigo, referencia, nombre, marca, categoria, precio, stock)
                 VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`;
    const r = await pool.query(sql, [codigo, referencia, nombre, marca, categoria, precio, stock]);
    res.json(r.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'no se pudo crear' });
  }
});

app.put('/api/products/:id', async (req, res) => {
  const id = req.params.id;
  const { codigo, referencia, nombre, marca, categoria, precio, stock } = req.body;
  try {
    const sql = `UPDATE products SET codigo=$1, referencia=$2, nombre=$3, marca=$4, categoria=$5, precio=$6, stock=$7, updated_at=now() WHERE id=$8 RETURNING *`;
    const r = await pool.query(sql, [codigo, referencia, nombre, marca, categoria, precio, stock, id]);
    res.json(r.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'no se pudo actualizar' });
  }
});

app.delete('/api/products/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM products WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'no se pudo eliminar' });
  }
});

// Guardar presupuesto
app.post('/api/presupuestos', async (req, res) => {
  const { cliente, items, total } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const seqRes = await client.query("SELECT nextval('presupuesto_seq') as n");
    const n = seqRes.rows[0].n;
    const voucherCode = `X-${String(n).padStart(8,'0')}`;
    const insertCab = await client.query(
      'INSERT INTO presupuestos (voucher_number, voucher_code, cliente, total) VALUES ($1,$2,$3,$4) RETURNING id, voucher_code, created_at',
      [n, voucherCode, cliente, total]
    );
    const presupuestoId = insertCab.rows[0].id;
    const stmt = 'INSERT INTO presupuesto_items (presupuesto_id, codigo, referencia, nombre, precio_unitario, cantidad, subtotal) VALUES ($1,$2,$3,$4,$5,$6,$7)';
    for (const it of items) {
      await client.query(stmt, [presupuestoId, it.codigo, it.referencia, it.nombre, it.precio_unitario, it.cantidad, it.subtotal]);
    }
    await client.query('COMMIT');
    res.json({ id: presupuestoId, voucher_code: insertCab.rows[0].voucher_code, created_at: insertCab.rows[0].created_at });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'no se pudo guardar presupuesto' });
  } finally {
    client.release();
  }
});

app.get('/api/presupuestos', async (req, res) => {
  const r = await pool.query('SELECT id, voucher_code, cliente, total, created_at FROM presupuestos ORDER BY created_at DESC LIMIT 200');
  res.json(r.rows);
});

app.get('/api/presupuestos/:id', async (req, res) => {
  const { id } = req.params;
  const cab = await pool.query('SELECT id, voucher_code, cliente, total, created_at FROM presupuestos WHERE id=$1', [id]);
  const items = await pool.query('SELECT codigo, referencia, nombre, precio_unitario, cantidad, subtotal FROM presupuesto_items WHERE presupuesto_id=$1', [id]);
  res.json({ ...cab.rows[0], items: items.rows });
});

app.delete('/api/presupuestos/:id', async (req, res) => {
  await pool.query('DELETE FROM presupuestos WHERE id=$1', [req.params.id]);
  res.json({ ok: true });
});

// Company settings (incluye logo upload)
const upload = multer({ dest: 'uploads/' });
app.post('/api/company', upload.single('logo'), async (req, res) => {
  const { razon_social, cuit, direccion, telefono, email } = req.body;
  const logo_path = req.file ? req.file.path : null;
  const exists = await pool.query('SELECT id FROM company_settings LIMIT 1');
  if (exists.rows.length) {
    await pool.query('UPDATE company_settings SET razon_social=$1, cuit=$2, direccion=$3, telefono=$4, email=$5, logo_path=COALESCE($6, logo_path), updated_at=now() WHERE id=$7', [razon_social, cuit, direccion, telefono, email, logo_path, exists.rows[0].id]);
  } else {
    await pool.query('INSERT INTO company_settings (razon_social, cuit, direccion, telefono, email, logo_path) VALUES ($1,$2,$3,$4,$5,$6)', [razon_social, cuit, direccion, telefono, email, logo_path]);
  }
  res.json({ ok: true });
});

app.get('/api/company', async (req, res) => {
  const r = await pool.query('SELECT * FROM company_settings ORDER BY id DESC LIMIT 1');
  res.json(r.rows[0] || null);
});

const port = process.env.PORT||4000;
app.listen(port, ()=> console.log('Server en', port));
