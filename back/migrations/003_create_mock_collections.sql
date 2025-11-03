-- Create mock database collections for orders, products, and bookings
-- These tables store the internal business data that AI can examine and update

-- Orders table
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id TEXT NOT NULL UNIQUE,
  customer_email TEXT NOT NULL,
  created_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'awaiting shipment',
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Products table
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_name TEXT NOT NULL,
  variants JSONB DEFAULT '[]'::jsonb,
  stock JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Bookings table
CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id TEXT NOT NULL UNIQUE,
  customer_email TEXT NOT NULL,
  date DATE NOT NULL,
  time TIME NOT NULL,
  staff TEXT NOT NULL,
  service TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed',
  preferred BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for faster lookups
CREATE INDEX IF NOT EXISTS idx_orders_order_id ON orders(order_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_products_product_name ON products(product_name);
CREATE INDEX IF NOT EXISTS idx_bookings_customer_email ON bookings(customer_email);
CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(date);
CREATE INDEX IF NOT EXISTS idx_bookings_date_time ON bookings(date, time);

-- Seed data for orders
INSERT INTO orders (order_id, customer_email, created_date, status, items, notes) VALUES
  ('45781', 'tomas.novak@example.com', '2025-09-25 10:30:00+00', 'awaiting shipment', 
   '[{"name": "Nike Air", "size": 42, "quantity": 1}]'::jsonb, 
   'Customer ordered sneakers size 42'),
  ('45782', 'jan.doe@example.com', '2025-10-15 14:20:00+00', 'shipped',
   '[{"name": "Adidas Runner", "size": 43, "quantity": 1}]'::jsonb,
   NULL),
  ('45783', 'marie.smith@example.com', '2025-11-01 09:15:00+00', 'awaiting shipment',
   '[{"name": "Puma Classic", "size": 41, "quantity": 2}]'::jsonb,
   NULL)
ON CONFLICT (order_id) DO NOTHING;

-- Seed data for products
INSERT INTO products (product_name, variants, stock) VALUES
  ('Nike Air', 
   '[{"size": 42, "color": "black"}, {"size": 43, "color": "black"}, {"size": 42, "color": "white"}, {"size": 43, "color": "white"}]'::jsonb,
   '[{"location": "central warehouse", "available": 15, "transferTime": null}, {"location": "Chodov store", "available": 5, "transferTime": null}]'::jsonb),
  ('iPhone 17 Pro',
   '[{"storage": "128GB", "color": "black"}, {"storage": "256GB", "color": "black"}, {"storage": "128GB", "color": "white"}]'::jsonb,
   '[{"location": "central warehouse", "available": 3, "transferTime": "2 business days"}, {"location": "Chodov store", "available": 0, "transferTime": null}]'::jsonb),
  ('Adidas Runner',
   '[{"size": 42, "color": "blue"}, {"size": 43, "color": "blue"}, {"size": 44, "color": "blue"}]'::jsonb,
   '[{"location": "central warehouse", "available": 8, "transferTime": null}, {"location": "Chodov store", "available": 2, "transferTime": null}]'::jsonb)
ON CONFLICT DO NOTHING;

-- Seed data for bookings
INSERT INTO bookings (booking_id, customer_email, date, time, staff, service, status, preferred) VALUES
  ('BK001', 'petr.klein@example.com', '2025-05-22', '14:00:00', 'Lenka', 'massage', 'confirmed', TRUE),
  ('BK002', 'petr.klein@example.com', '2025-05-22', '14:45:00', 'Jana', 'massage', 'confirmed', FALSE),
  ('BK003', 'anna.novak@example.com', '2025-05-22', '15:30:00', 'Lenka', 'massage', 'confirmed', FALSE),
  ('BK004', 'jana.dvorak@example.com', '2025-05-23', '10:00:00', 'Jana', 'facial', 'confirmed', TRUE),
  ('BK005', 'petr.klein@example.com', '2025-05-24', '16:00:00', 'Lenka', 'massage', 'confirmed', TRUE)
ON CONFLICT (booking_id) DO NOTHING;

-- Add updated_at trigger function if it doesn't exist
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add triggers for updated_at
DROP TRIGGER IF EXISTS update_orders_updated_at ON orders;
CREATE TRIGGER update_orders_updated_at
    BEFORE UPDATE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_products_updated_at ON products;
CREATE TRIGGER update_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_bookings_updated_at ON bookings;
CREATE TRIGGER update_bookings_updated_at
    BEFORE UPDATE ON bookings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();


