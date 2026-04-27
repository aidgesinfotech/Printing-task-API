const db = require('../config/db');

async function setupPaymentSettings() {
  try {
    console.log('Checking payment settings...');

    // Check if payment settings exist
    const [settings] = await db.execute('SELECT * FROM payment_settings LIMIT 1');

    if (settings.length === 0) {
      console.log('Creating default payment settings...');
      await db.execute(`
        INSERT INTO payment_settings (isRazorpayEnabled, razorpayKeyId, razorpayKeySecret)
        VALUES (0, '', '')
      `);
      console.log('Default payment settings created.');
    } else {
      console.log('Payment settings found:', {
        id: settings[0].id,
        isRazorpayEnabled: settings[0].isRazorpayEnabled,
        hasKeyId: !!settings[0].razorpayKeyId,
        hasKeySecret: !!settings[0].razorpayKeySecret
      });
    }

    // Check if keys are configured
    const [currentSettings] = await db.execute('SELECT * FROM payment_settings LIMIT 1');
    const setting = currentSettings[0];

    if (!setting.razorpayKeyId || !setting.razorpayKeySecret || setting.razorpayKeyId === '' || setting.razorpayKeyId === 'YOUR_KEY_ID') {
      console.log('\n⚠️  WARNING: Razorpay keys are not configured!');
      console.log('\nTo configure Razorpay:');
      console.log('1. Log in to https://dashboard.razorpay.com/');
      console.log('2. Go to Settings → API Keys');
      console.log('3. Copy your Key ID and Key Secret');
      console.log('4. Run this command to update:');
      console.log(`\nUPDATE payment_settings SET isRazorpayEnabled = 1, razorpayKeyId = 'YOUR_KEY_ID', razorpayKeySecret = 'YOUR_KEY_SECRET' WHERE id = ${setting.id};`);
      console.log('\nOr use the admin panel to configure payment settings.');
    } else {
      console.log('\n✅ Razorpay keys are configured!');
      console.log('Payment gateway is ready to use.');
    }

    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

setupPaymentSettings();
