-- Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(80) UNIQUE NOT NULL,
    password_hash VARCHAR(128) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'flw',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Breeds table
CREATE TABLE breeds (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    species VARCHAR(50),
    origin_region TEXT,
    avg_milk_yield VARCHAR(100),
    traits TEXT,
    image_url VARCHAR(255),
    latitude FLOAT,
    longitude FLOAT
);

-- Identifications
CREATE TABLE identifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    confirmed_breed_id INTEGER NOT NULL REFERENCES breeds(id),
    ai_predicted_breed_name VARCHAR(100),
    ai_confidence_score FLOAT,
    image_url VARCHAR(255) NOT NULL,
    gps_latitude FLOAT,
    gps_longitude FLOAT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO breeds (name, species, origin_region, traits, latitude, longitude) VALUES
('Gir', 'Cattle', 'Saurashtra, Gujarat', 'High milk yield, distinct red coat, convex forehead.', 21.52, 70.47),
('Sahiwal', 'Cattle', 'Punjab region', 'Heat-tolerant, reddish-brown color, drooping ears.', 31.00, 72.00),
('Murrah', 'Buffalo', 'Haryana', 'Jet black color, tightly curled horns, high-fat milk.', 29.05, 76.08);
