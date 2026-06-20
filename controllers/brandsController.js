const Brands = require('../models/brandsModel');
const BrandConfig = require('../models/brandConfigModel');
const { getCompanyId } = require('../utils/companyContext');

/** Same fields as GET /api/brand-config/getBrandConfig `data` + company identity. */
function mapPublicBrandPayload(brand, configRow) {
    if (!brand || !configRow) return null;
    return {
        ...configRow,
        brandName: brand.brandName || configRow.company_name || '',
        whiteLogo: configRow.whiteLogo || brand.whiteLogo || '',
        blackLogo: configRow.blackLogo || brand.blackLogo || '',
        favicon: configRow.favicon || '',
        logo: configRow.logo || configRow.whiteLogo || configRow.blackLogo || brand.blackLogo || brand.whiteLogo || '',
        primaryColor: configRow.primaryColor || brand.primaryColor || '',
        mobile: configRow.mobile || brand.mobile || '',
        email: configRow.email || brand.email || '',
        domain: configRow.domain != null && configRow.domain !== '' ? configRow.domain : (brand.domain || null),
        address: configRow.address || '',
        facebookURL: configRow.facebookURL || '',
        instagramURL: configRow.instagramURL || '',
        youtubeURL: configRow.youtubeURL || '',
        twitterURL: configRow.twitterURL || '',
        linkedinURL: configRow.linkedinURL || '',
        currency_symbol: configRow.currency_symbol || '₹',
        currency: configRow.currency || 'INR',
        company_name: configRow.company_name || brand.brandName || '',
        gst_number: configRow.gst_number || '',
        pan_number: configRow.pan_number || '',
        invoice_prefix: configRow.invoice_prefix || 'INV',
        invoice_terms: configRow.invoice_terms || '',
        invoice_footer_note: configRow.invoice_footer_note || '',
        bank_name: configRow.bank_name || '',
        bank_account_number: configRow.bank_account_number || '',
        bank_ifsc: configRow.bank_ifsc || '',
        bank_account_name: configRow.bank_account_name || ''
    };
}

exports.createBrand = async (req, res) => {
    try {

        // Extract brand-specific config fields from request body
        const brandConfigData = {
            whiteLogo: req.body.whiteLogo || '',
            blackLogo: req.body.blackLogo || '',
            primaryColor: req.body.primaryColor || '',
            mobile: req.body.mobile || '',
            email: req.body.email || '',
            domain: req.body.domain || ''
        };

        // Remove these fields from brand creation data
        const brandData = { ...req.body };
        delete brandData.whiteLogo;
        delete brandData.blackLogo;
        delete brandData.primaryColor;
        delete brandData.mobile;
        delete brandData.email;
        delete brandData.domain;

        const result = await Brands.create(brandData);

        if (result && result.data && result.data.insertId) {
            const brandId = result.data.insertId;

            const Siteconfigs = require('../models/siteconfigModel');
            const siteconfigs = await Siteconfigs.getAll();

            let logo = '';
            let primaryColor = '';

            if (siteconfigs && siteconfigs.data && siteconfigs.data.length > 0) {
                const superAdminConfig = siteconfigs.data[0];
                logo = superAdminConfig.logo || '';
                primaryColor = superAdminConfig.primaryColor || '';
            }

            await BrandConfig.create({
                brandId: brandId,
                logo: logo,
                whiteLogo: brandConfigData.whiteLogo,
                blackLogo: brandConfigData.blackLogo,
                primaryColor: brandConfigData.primaryColor || primaryColor,
                twitterURL: '',
                youtubeURL: '',
                instagramURL: '',
                facebookURL: '',
                mobile: brandConfigData.mobile,
                email: brandConfigData.email,
                domain: brandConfigData.domain
            });


            return res.status(201).json({
                status: 'success',
                message: 'Brand created successfully',
                id: brandId,
                brandCode: result.data.brandCode
            });
        } else {
            return res.status(500).json({ error: 'Failed to create Brand' });
        }
    } catch (err) {
        console.error('Error creating Brand:', err);
        return res.status(500).json({ error: 'Internal server error', details: err.message });
    }
};

exports.getAllBrands = async (req, res) => {
    try {
        const result = await Brands.getAll();
        return res.status(200).json(result);
    } catch (err) {
        console.error('Error fetching Brands:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

exports.getBrandById = async (req, res) => {
    try {
        const id = req.params.id;
        const brand = await Brands.getById(id);
        if (!brand) {
            return res.status(404).json({ error: 'Brand not found' });
        }
        return res.status(200).json({ status: 'success', data: brand });
    } catch (err) {
        console.error('Error fetching Brand:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

exports.updateBrand = async (req, res) => {
    try {
        const id = req.params.id;
        const result = await Brands.update(id, req.body);
        if (result && result.affectedRows > 0) {
            return res.status(200).json({ status: 'success', message: 'Brand updated successfully' });
        } else {
            return res.status(404).json({ error: 'Brand not found' });
        }
    } catch (err) {
        console.error('Error updating Brand:', err);
        return res.status(500).json({ error: 'Internal server error', details: err.message });
    }
};

exports.updateBrandStatus = async (req, res) => {
    try {
        const id = req.params.id;
        const { isActive } = req.body;
        const result = await Brands.updateStatus(id, isActive);
        if (result && result.affectedRows > 0) {
            return res.status(200).json({ status: 'success', message: 'Brand status updated successfully' });
        } else {
            return res.status(404).json({ error: 'Brand not found' });
        }
    } catch (err) {
        console.error('Error updating Brand status:', err);
        return res.status(500).json({ error: 'Internal server error', details: err.message });
    }
};

exports.deleteBrand = async (req, res) => {
    try {
        const id = req.params.id;
        const result = await Brands.delete(id);
        if (result && result.affectedRows > 0) {
            return res.status(200).json({ status: 'success', message: 'Brand deleted successfully' });
        } else {
            return res.status(404).json({ error: 'Brand not found' });
        }
    } catch (err) {
        console.error('Error deleting Brand:', err);
        return res.status(500).json({ error: 'Internal server error', details: err.message });
    }
};

/** Public branding — single company (no brand code). */
exports.getBranding = async (req, res) => {
    try {
        const companyId = await getCompanyId();
        const brand = await Brands.getById(companyId);
        if (!brand) {
            return res.status(404).json({ error: 'Company not configured' });
        }

        let brandConfig = await BrandConfig.getByBrand(companyId);
        if (!brandConfig?.data) {
            brandConfig = await BrandConfig.getDefault();
        }
        if (!brandConfig?.data) {
            return res.status(404).json({ error: 'Site configuration not found' });
        }

        const data = mapPublicBrandPayload(brand, brandConfig.data);
        return res.status(200).json({ status: 'success', data });
    } catch (err) {
        console.error('Error fetching branding:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};