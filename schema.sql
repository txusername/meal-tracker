-- Meals library
CREATE TABLE IF NOT EXISTS meals (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  category VARCHAR(50) NOT NULL, -- breakfast, pre_workout, post_workout, lunch, dinner, snack
  calories NUMERIC(7,1) NOT NULL,
  protein DECIMAL(6,1) NOT NULL,
  carbs DECIMAL(6,1) NOT NULL,
  fiber DECIMAL(6,1) NOT NULL DEFAULT 0,
  fat DECIMAL(6,1) NOT NULL,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Weekly meal plan slots
CREATE TABLE IF NOT EXISTS meal_plan (
  id SERIAL PRIMARY KEY,
  plan_date DATE NOT NULL,
  meal_slot VARCHAR(50) NOT NULL, -- breakfast, pre_workout, post_workout, lunch, dinner, snack
  meal_id INT REFERENCES meals(id),
  checked_off BOOLEAN DEFAULT FALSE,
  checked_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(plan_date, meal_slot)
);

-- MCP API key
CREATE TABLE IF NOT EXISTS api_keys (
  id SERIAL PRIMARY KEY,
  key_hash VARCHAR(255) NOT NULL,
  label VARCHAR(100),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Seed with initial meals from the plan
INSERT INTO meals (name, category, calories, protein, carbs, fiber, fat, notes) VALUES
('4 Egg Omelet + Oats + Banana', 'breakfast', 520, 40, 75, 7, 18, 'Use whole eggs, rolled oats'),
('Greek Yogurt + Granola + Berries', 'pre_workout', 310, 20, 45, 4, 5, 'Full fat Greek yogurt'),
('Protein Shake + Rice Cakes + PB', 'post_workout', 480, 40, 50, 3, 12, '2 scoops whey, 2 rice cakes, 1 tbsp PB'),
('Chicken Breast + Rice + Roasted Veg', 'lunch', 520, 50, 60, 6, 8, '6oz chicken, 1 cup rice, mixed veg'),
('Salmon + Sweet Potato + Greens', 'dinner', 520, 35, 40, 8, 25, '6oz salmon, medium sweet potato'),
('Cottage Cheese + Fruit', 'snack', 220, 25, 20, 2, 3, '1 cup cottage cheese, mixed fruit'),
('Chicken + Pasta + Marinara', 'dinner', 580, 45, 65, 5, 10, 'Lean ground chicken or breast'),
('Turkey Wrap + Veggies', 'lunch', 450, 40, 45, 5, 12, 'Whole wheat wrap, deli turkey'),
('Overnight Oats + Protein Powder', 'breakfast', 490, 38, 60, 8, 12, 'Prep night before'),
('Rice + Ground Beef + Peppers', 'lunch', 540, 42, 55, 4, 14, 'Extra lean ground beef')
ON CONFLICT DO NOTHING;

-- Signed-in devices (Android app, PWA). Only SHA-256 hashes of tokens are stored.
CREATE TABLE IF NOT EXISTS device_tokens (
  id SERIAL PRIMARY KEY,
  token_hash CHAR(64) UNIQUE NOT NULL,
  device_name VARCHAR(100),
  created_at TIMESTAMP DEFAULT NOW(),
  last_used_at TIMESTAMP,
  revoked_at TIMESTAMP
);

-- Wrong-PIN attempts, for the sign-in lockout
CREATE TABLE IF NOT EXISTS auth_failures (id SERIAL PRIMARY KEY, created_at TIMESTAMP DEFAULT NOW());

-- Shared daily macro targets (single row)
CREATE TABLE IF NOT EXISTS macro_targets (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  calories NUMERIC(7,1) NOT NULL,
  protein NUMERIC(6,1) NOT NULL,
  carbs NUMERIC(6,1) NOT NULL,
  fiber NUMERIC(6,1) NOT NULL,
  fat NUMERIC(6,1) NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW(),
  updated_by VARCHAR(50)
);

-- Android app push tokens, for Briggs' notifications
CREATE TABLE IF NOT EXISTS app_push_tokens (
  token VARCHAR(200) PRIMARY KEY,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Weigh-ins synced from Health Connect by the Android app
CREATE TABLE IF NOT EXISTS body_measurements (
  measured_at TIMESTAMPTZ PRIMARY KEY,
  weight_kg NUMERIC(6,2),
  body_fat_pct NUMERIC(5,2),
  lean_mass_kg NUMERIC(6,2),
  water_kg NUMERIC(6,2),
  bone_kg NUMERIC(5,2)
);
