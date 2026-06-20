const db = require('../config/db');
const { resetCompanyIdCache } = require('../utils/companyContext');
const { tableHasColumn, dropColumnIfExists, dropIndexIfExists } = require('../utils/dbSchema');

async function migrateSingleCompany() {
  try {
    const [brands] = await db.execute('SELECT id FROM brands ORDER BY id ASC LIMIT 1');
    let companyId = brands[0]?.id;

    if (!companyId) {
      const hasBrandCode = await tableHasColumn('brands', 'brandCode');
      if (hasBrandCode) {
        await db.execute(
          `INSERT INTO brands (brandCode, brandName, isActive, created_at, updated_at)
           VALUES ('company', 'Company', 1, NOW(), NOW())`
        );
      } else {
        const hasIsActive = await tableHasColumn('brands', 'isActive');
        if (hasIsActive) {
          await db.execute(
            `INSERT INTO brands (brandName, isActive, created_at, updated_at) VALUES ('Company', 1, NOW(), NOW())`
          );
        } else {
          await db.execute(
            `INSERT INTO brands (brandName, created_at, updated_at) VALUES ('Company', NOW(), NOW())`
          );
        }
      }
      const [ins] = await db.execute('SELECT LAST_INSERT_ID() AS id');
      companyId = ins[0].id;
      console.log('Created default company brand id=', companyId);
    }

    const tablesWithBrandId = ['customers', 'vendors', 'users'];
    for (const table of tablesWithBrandId) {
      try {
        if (await tableHasColumn(table, 'brandId')) {
          await db.execute(
            `UPDATE \`${table}\` SET brandId = ? WHERE brandId IS NULL OR brandId = 0`,
            [companyId]
          );
        }
      } catch (err) {
        console.warn(`normalize brandId on ${table}:`, err.message);
      }
    }

    await dropIndexIfExists('contact_leads', 'idx_brandCode');
    await dropColumnIfExists('contact_leads', 'brandCode');
    await dropIndexIfExists('brands', 'brandCode');
    await dropColumnIfExists('brands', 'brandCode');

    const [cfg] = await db.execute('SELECT id FROM brand_config WHERE brandId = ? LIMIT 1', [companyId]);
    if (!cfg.length) {
      await db.execute(
        `INSERT INTO brand_config (brandId, logo, whiteLogo, blackLogo, favicon, primaryColor, created_at, updated_at)
         VALUES (?, '', '', '', '', '#f55b04', NOW(), NOW())`,
        [companyId]
      );
      console.log('Created default brand_config for company');
    }

    resetCompanyIdCache();
    console.log('Single-company migration complete');
  } catch (err) {
    console.warn('migrateSingleCompany:', err.message);
  }
}

module.exports = migrateSingleCompany;
