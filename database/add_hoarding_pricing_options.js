/**
 * Migration: Add tiered pricing slabs + extra options to hoardings table
 * Run: node API/database/add_hoarding_pricing_options.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../config/db');

async function migrate() {
    try {
        console.log('Running migration: hoarding pricing slabs + extra options...');

        // Add pricing_slabs column (JSON array of {minDays, maxDays, pricePerDay})
        await db.query(`
            ALTER TABLE hoardings
            ADD COLUMN IF NOT EXISTS pricing_slabs JSON NULL COMMENT 'Tiered pricing: [{minDays, maxDays, pricePerDay}]'
        `).catch(() => {
            return db.query(`ALTER TABLE hoardings ADD COLUMN pricing_slabs JSON NULL`);
        });

        // Add extra_option_groups column (JSON array of groups with options)
        await db.query(`
            ALTER TABLE hoardings
            ADD COLUMN IF NOT EXISTS extra_option_groups JSON NULL COMMENT 'Extra add-on groups: [{groupName, required, options:[{name,price}]}]'
        `).catch(() => {
            return db.query(`ALTER TABLE hoardings ADD COLUMN extra_option_groups JSON NULL`);
        });

        // Add extra booking columns to bookings table
        await db.query(`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS base_amount DECIMAL(12,2) DEFAULT 0`)
            .catch(() => db.query(`ALTER TABLE bookings ADD COLUMN base_amount DECIMAL(12,2) DEFAULT 0`));
        await db.query(`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS extras_amount DECIMAL(12,2) DEFAULT 0`)
            .catch(() => db.query(`ALTER TABLE bookings ADD COLUMN extras_amount DECIMAL(12,2) DEFAULT 0`));
        await db.query(`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS selected_extras JSON NULL`)
            .catch(() => db.query(`ALTER TABLE bookings ADD COLUMN selected_extras JSON NULL`));
        await db.query(`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS price_per_day DECIMAL(10,2) DEFAULT 0`)
            .catch(() => db.query(`ALTER TABLE bookings ADD COLUMN price_per_day DECIMAL(10,2) DEFAULT 0`));

        console.log('Migration complete!');
        process.exit(0);
    } catch (err) {
        console.error('Migration failed:', err.message);
        process.exit(1);
    }
}

migrate();
