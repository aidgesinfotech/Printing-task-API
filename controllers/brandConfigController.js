const BrandConfig = require('../models/brandConfigModel');
const { getCompanyId } = require('../utils/companyContext');

exports.getBrandConfigByAuth = async (req, res) => {
    try {
        const companyId = await getCompanyId();
        let results = await BrandConfig.getByBrand(companyId);
        if (!results?.data) {
            results = await BrandConfig.getDefault();
        }
        res.status(200).json(results);
    } catch (err) {
        console.error('Error fetching Brand Config:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.updateBrandConfigByAuth = async (req, res) => {
    try {
        const companyId = await getCompanyId();
        let brandConfig = await BrandConfig.getByBrand(companyId);
        if (!brandConfig?.data) {
            brandConfig = await BrandConfig.getDefault();
        }
        if (!brandConfig?.data) {
            return res.status(404).json({ error: 'Site configuration not found' });
        }

        const configId = brandConfig.data.id;
        const result = await BrandConfig.update(configId, req.body);

        if (result && result.data && result.data.affectedRows > 0) {
            return res.status(200).json({ status: 'success', message: 'Brand config updated successfully' });
        }

        return res.status(404).json({ error: 'Brand config not found' });
    } catch (err) {
        console.error('Error updating Brand Config:', err);
        return res.status(500).json({ error: 'Internal server error', details: err.message });
    }
};
