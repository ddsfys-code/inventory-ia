CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE SEQUENCE IF NOT EXISTS presupuesto_seq START 1;

CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  codigo TEXT UNIQUE NOT NULL,
  referencia TEXT,
  nombre TEXT NOT NULL,
  marca TEXT,
  categoria TEXT,
  precio NUMERIC(12,2) NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE presupuestos (
  id BIGSERIAL PRIMARY KEY,
  voucher_number BIGINT NOT NULL UNIQUE,
  voucher_code TEXT NOT NULL UNIQUE,
  cliente TEXT,
  total NUMERIC(12,2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE presupuesto_items (
  id BIGSERIAL PRIMARY KEY,
  presupuesto_id BIGINT REFERENCES presupuestos(id) ON DELETE CASCADE,
  codigo TEXT,
  referencia TEXT,
  nombre TEXT,
  precio_unitario NUMERIC(12,2),
  cantidad INTEGER,
  subtotal NUMERIC(12,2)
);

CREATE TABLE company_settings (
  id SERIAL PRIMARY KEY,
  razon_social TEXT,
  cuit TEXT,
  direccion TEXT,
  telefono TEXT,
  email TEXT,
  logo_path TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Indexes para mejorar búsqueda
CREATE INDEX IF NOT EXISTS idx_products_codigo ON products (lower(codigo));
CREATE INDEX IF NOT EXISTS idx_products_nombre ON products (lower(nombre));
CREATE INDEX IF NOT EXISTS idx_products_referencia ON products (lower(referencia));
CREATE INDEX IF NOT EXISTS idx_products_marca ON products (lower(marca));
CREATE INDEX IF NOT EXISTS idx_products_categoria ON products (lower(categoria));
