require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../config/db');

async function run() {
  // booking_status: the workflow status
  try {
    await db.query(`ALTER TABLE bookings ADD COLUMN booking_status VARCHAR(50) DEFAULT 'order_received'`);
    console.log('booking_status added');
  } catch(e) { console.log('booking_status:', e.message); }

  // proof_image: admin uploads proof when mounting complete
  try {
    await db.query(`ALTER TABLE bookings ADD COLUMN proof_image TEXT NULL`);
    console.log('proof_image added');
  } catch(e) { console.log('proof_image:', e.message); }

  // status_history: JSON array of {status, timestamp, note, updatedBy}
  try {
    await db.query(`ALTER TABLE bookings ADD COLUMN status_history JSON NULL`);
    console.log('status_history added');
  } catch(e) { console.log('status_history:', e.message); }

  // admin_note: note per status update
  try {
    await db.query(`ALTER TABLE bookings ADD COLUMN admin_note TEXT NULL`);
    console.log('admin_note added');
  } catch(e) { console.log('admin_note:', e.message); }

  console.log('Done');
  process.exit(0);
}
run();
