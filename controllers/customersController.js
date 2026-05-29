const Customers = require('../models/customersModel');
const bcrypt = require('bcryptjs');
const db = require('../config/db');


exports.createCustomer = async (req, res) => {
    try {
        const { name, email, password, mobile, address, city, state, zipCode, country, isActive } = req.body;
        const brandId = req.userDetails.brandId;

        if (!name || !email || !brandId) {
            return res.status(400).json({ error: 'Name, email, and brandId are required' });
        }

        const hashedPassword = password ? await bcrypt.hash(password, 10) : null;

        const result = await Customers.create({ name, email, password: hashedPassword, mobile, address, city, state, zipCode, country, brandId, isActive: isActive !== undefined ? isActive : 1 });
        res.status(201).json({ message: 'Customer created', id: result.data.insertId });
    } catch (err) {
        console.error('Error creating customer:', err);
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'Email already exists' });
        }
        res.status(500).json({ error: 'Internal server error' });
    }
};

// Public: check if a customer exists by email or mobile
exports.checkExists = async (req, res) => {
    try {
        const { email, mobile } = req.query;

        if (!email && !mobile) {
            return res.status(400).json({ error: 'Provide email or mobile to check' });
        }

        if (email) {
            const byEmail = await Customers.getByEmail(email);
            if (byEmail.data) {
                return res.status(200).json({ status: 'success', exists: true, field: 'email' });
            }
        }

        if (mobile) {
            const byMobile = await Customers.getByMobile(mobile);
            if (byMobile.data) {
                return res.status(200).json({ status: 'success', exists: true, field: 'mobile' });
            }
        }

        return res.status(200).json({ status: 'success', exists: false });
    } catch (err) {
        console.error('Error checking customer existence:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

exports.getAllCustomers = async (req, res) => {
    try {
        const results = await Customers.getAll();
        res.status(200).json(results);
    } catch (err) {
        console.error('Error fetching customers:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.getAllCustomersByPage = async (req, res) => {
    try {
        const { limit = 10, page = 1, searchtxt = '', account_type = '' } = req.query;
        const brandId = req.userDetails.brandId;

        if (!brandId) {
            return res.status(400).json({ error: 'Brand ID not found in user details' });
        }

        const results = await Customers.getAllByPage(Number(limit), Number(page), searchtxt, brandId, account_type);

        res.status(200).json({
            status: 'success',
            data: results.data,
            totalCount: results.totalCount,
            totalPages: Math.ceil(results.totalCount / limit),
            currentPage: page
        });
    } catch (err) {
        console.error('Error fetching customers:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.getCustomerById = async (req, res) => {
    try {
        const { id } = req.params;
        const result = await Customers.getById(id);
        if (!result.data) {
            return res.status(404).json({ error: 'Customer not found' });
        }
        res.status(200).json(result);
    } catch (err) {
        console.error('Error fetching customer:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.updateCustomer = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Security check: if user is Customer type, they can only update their own profile
        if (req.userDetails?.type === 'Customer') {
            const customerIdFromToken = req.userDetails?.data?.id;
            if (parseInt(id) !== customerIdFromToken) {
                return res.status(403).json({ error: 'Forbidden - You can only update your own profile' });
            }
        }
        
        const { name, email, password, mobile, address, city, state, zipCode, country, isActive, alternateMobile, avatar, pincode, companyName, gstNumber,
                account_type, company_name, gst_number, credit_limit, custom_discount, is_corporate_approved } = req.body;

        const existingCustomer = await Customers.getById(id);
        if (!existingCustomer.data) {
            return res.status(404).json({ error: 'Customer not found' });
        }

        if (email && email !== existingCustomer.data.email) {
            const emailCheck = await Customers.getByEmail(email);
            if (emailCheck.data) {
                return res.status(400).json({ error: 'Email already exists' });
            }
        }

        const hashedPassword = password ? await bcrypt.hash(password, 10) : null;
        
        // Handle zipCode/pincode mapping
        const finalZipCode = zipCode || pincode || existingCustomer.data.zipCode;

        const updateData = { 
            name, 
            email, 
            mobile, 
            address, 
            city, 
            state, 
            zipCode: finalZipCode, 
            country,
            isActive,
            alternateMobile,
            avatar,
            companyName,
            gstNumber,
            // Corporate fields
            account_type,
            company_name,
            gst_number,
            credit_limit,
            custom_discount,
            is_corporate_approved
        };
        
        // Only include password if provided
        if (hashedPassword) {
            updateData.password = hashedPassword;
        }

        const result = await Customers.update(id, updateData);
        
        res.status(200).json({ 
            status: 'success',
            message: 'Customer updated',
            data: result.data 
        });
    } catch (err) {
        console.error('Error updating customer:', err);
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'Email already exists' });
        }
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.updateCustomerProfile = async (req, res) => {
    try {
        // Get customer ID from auth token (set by auth middleware)
        const customerId = req.userDetails?.data?.id;
        if (!customerId) {
            return res.status(401).json({ error: 'Unauthorized - Customer not found in token' });
        }

        const { name, email, mobile, address, city, state, zipCode, country, avatar, gst_number } = req.body;

        const existingCustomer = await Customers.getById(customerId);
        if (!existingCustomer.data) {
            return res.status(404).json({ error: 'Customer not found' });
        }

        if (email && email !== existingCustomer.data.email) {
            const emailCheck = await Customers.getByEmail(email);
            if (emailCheck.data) {
                return res.status(400).json({ error: 'Email already exists' });
            }
        }

        const updateData = { 
            name, 
            email, 
            mobile, 
            address, 
            city, 
            state, 
            zipCode: zipCode || existingCustomer.data.zipCode, 
            country,
            avatar,
            gst_number: gst_number || null
        };

        const result = await Customers.update(customerId, updateData);
        
        res.status(200).json({ 
            status: 'success',
            message: 'Profile updated successfully',
            data: result.data
        });
    } catch (err) {
        console.error('Error updating customer profile:', err);
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'Email already exists' });
        }
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        
        // Get customer ID from auth token
        const customerId = req.userDetails?.data?.id;
        if (!customerId) {
            return res.status(401).json({ error: 'Unauthorized - Customer not found in token' });
        }

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ error: 'Current password and new password are required' });
        }

        // Get customer with password
        const existingCustomer = await Customers.getById(customerId);
        if (!existingCustomer.data) {
            return res.status(404).json({ error: 'Customer not found' });
        }

        const customer = existingCustomer.data;

        // Verify current password
        const isPasswordValid = await bcrypt.compare(currentPassword, customer.password);
        if (!isPasswordValid) {
            return res.status(400).json({ error: 'Current password is incorrect' });
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update password in database
        await db.execute('UPDATE customers SET password = ? WHERE id = ?', [hashedPassword, customerId]);

        res.status(200).json({
            status: 'success',
            message: 'Password changed successfully'
        });
    } catch (err) {
        console.error('Error changing password:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.deleteCustomer = async (req, res) => {
    try {
        const { id } = req.params;
        const existingCustomer = await Customers.getById(id);
        if (!existingCustomer.data) {
            return res.status(404).json({ error: 'Customer not found' });
        }
        await Customers.delete(id);
        res.status(200).json({ message: 'Customer deleted' });
    } catch (err) {
        console.error('Error deleting customer:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.customerLogin = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        const customerResult = await Customers.getByEmail(email);
        if (!customerResult.data) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const customer = customerResult.data;
        const bcrypt = require('bcryptjs');
        const isPasswordValid = await bcrypt.compare(password, customer.password);

        if (!isPasswordValid) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // Generate JWT token
        const jwt = require('jsonwebtoken');
        const token = jwt.sign(
            { id: customer.id, type: 'Customer' },
            process.env.JWT_KEY,
            { expiresIn: '7d' }
        );

        // Update customer token in database
        await db.execute('UPDATE customers SET token = ? WHERE id = ?', [token, customer.id]);

        const { password: _, token: __, ...customerData } = customer;

        res.status(200).json({
            status: 'success',
            message: 'Login successful',
            data: {
                ...customerData,
                token
            }
        });
    } catch (err) {
        console.error('Error during customer login:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.customerRegister = async (req, res) => {
    try {
        const { firstName, lastName, email, password, mobile, address, city, state, zipCode, country, brandCode } = req.body;

        if (!firstName || !lastName || !email || !password) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        const existingCustomer = await Customers.getByEmail(email);
        if (existingCustomer.data) {
            return res.status(400).json({ error: 'Email already registered' });
        }

        if (mobile) {
            const existingByMobile = await Customers.getByMobile(mobile);
            if (existingByMobile.data) {
                return res.status(400).json({ error: 'Mobile already registered' });
            }
        }

        const bcrypt = require('bcryptjs');
        const hashedPassword = await bcrypt.hash(password, 10);

        const name = `${firstName} ${lastName}`;

        let brandId = null;
        if (brandCode) {
            const Brands = require('../models/brandsModel');
            const brand = await Brands.getByCode(brandCode);
            if (brand && brand.id) {
                brandId = brand.id;
            } else {
                return res.status(400).json({ error: 'Invalid brandCode' });
            }
        } else {
            return res.status(400).json({ error: 'brandCode is required' });
        }

        const newCustomer = {
            name,
            email,
            mobile: mobile || '',
            password: hashedPassword,
            address: address || '',
            city: city || '',
            state: state || '',
            zipCode: zipCode || '',
            country: country || '',
            brandId,
            isActive: true
        };

        const result = await Customers.create(newCustomer);

        if (result && result.data && result.data.insertId) {
            const { password: _, ...customerData } = { ...newCustomer, id: result.data.insertId };

            res.status(201).json({
                status: 'success',
                message: 'Registration successful',
                data: customerData
            });
        } else {
            res.status(500).json({ error: 'Failed to create customer' });
        }
    } catch (err) {
        console.error('Error during customer registration:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// ── CORPORATE CUSTOMER ENDPOINTS ─────────────────────────────────────────────

/** Customer requests corporate upgrade */
exports.requestCorporateUpgrade = async (req, res) => {
    try {
        const customerId = req.userDetails?.data?.id;
        if (!customerId) return res.status(401).json({ error: 'Unauthorized' });

        const { company_name, gst_number } = req.body;
        if (!company_name || !gst_number) {
            return res.status(400).json({ error: 'company_name and gst_number are required' });
        }

        await db.execute(
            `UPDATE customers SET account_type='corporate', company_name=?, gst_number=?, is_corporate_approved=0 WHERE id=?`,
            [company_name, gst_number, customerId]
        );

        res.json({ status: 'success', message: 'Corporate upgrade request submitted. Awaiting admin approval.' });
    } catch (err) {
        console.error('requestCorporateUpgrade error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

/** Get corporate profile (credit, discount, GST) */
exports.getCorporateProfile = async (req, res) => {
    try {
        const customerId = req.userDetails?.data?.id;
        if (!customerId) return res.status(401).json({ error: 'Unauthorized' });

        const [rows] = await db.execute(
            `SELECT id, name, email, mobile, account_type, company_name, gst_number,
                    credit_limit, credit_used, custom_discount, is_corporate_approved, wallet_balance
             FROM customers WHERE id=?`,
            [customerId]
        );

        if (!rows.length) return res.status(404).json({ error: 'Customer not found' });

        const c = rows[0];
        res.json({
            status: 'success',
            data: {
                ...c,
                credit_available: parseFloat(c.credit_limit) - parseFloat(c.credit_used)
            }
        });
    } catch (err) {
        console.error('getCorporateProfile error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

/** Admin: approve/update corporate customer */
exports.adminUpdateCorporate = async (req, res) => {
    try {
        const { id } = req.params;
        const { is_corporate_approved, credit_limit, custom_discount, company_name, gst_number } = req.body;

        const fields = [];
        const params = [];

        if (is_corporate_approved !== undefined) { fields.push('is_corporate_approved=?'); params.push(is_corporate_approved); }
        if (credit_limit !== undefined)           { fields.push('credit_limit=?');           params.push(credit_limit); }
        if (custom_discount !== undefined)        { fields.push('custom_discount=?');        params.push(custom_discount); }
        if (company_name !== undefined)           { fields.push('company_name=?');           params.push(company_name); }
        if (gst_number !== undefined)             { fields.push('gst_number=?');             params.push(gst_number); }

        if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

        params.push(id);
        await db.execute(`UPDATE customers SET ${fields.join(',')} WHERE id=?`, params);

        res.json({ status: 'success', message: 'Corporate customer updated' });
    } catch (err) {
        console.error('adminUpdateCorporate error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

/** Get B2B price for a product option (applies custom_discount) */
exports.getB2BPrice = async (req, res) => {
    try {
        const customerId = req.userDetails?.data?.id;
        if (!customerId) return res.status(401).json({ error: 'Unauthorized' });

        const [custRows] = await db.execute(
            `SELECT account_type, is_corporate_approved, custom_discount FROM customers WHERE id=?`,
            [customerId]
        );
        if (!custRows.length) return res.status(404).json({ error: 'Customer not found' });

        const cust = custRows[0];
        const isCorporate = cust.account_type === 'corporate' && cust.is_corporate_approved === 1;
        const discount = isCorporate ? parseFloat(cust.custom_discount) : 0;

        const { productId } = req.params;
        const [prodRows] = await db.execute(`SELECT variations, meta FROM products WHERE id=?`, [productId]);
        if (!prodRows.length) return res.status(404).json({ error: 'Product not found' });

        let variations = [];
        try { variations = JSON.parse(prodRows[0].variations || '[]'); } catch { variations = []; }

        let meta = {};
        try { meta = JSON.parse(prodRows[0].meta || '{}'); } catch { meta = {}; }

        const applyPct = (price) => {
            const p = parseFloat(price);
            if (!p || Number.isNaN(p)) return null;
            return Math.round(p * (1 - discount / 100) * 100) / 100;
        };

        // Apply B2B discount to each option price
        const b2bVariations = variations.map((group) => ({
            ...group,
            options: (group.options || []).map((opt) => ({
                ...opt,
                b2bPrice: opt.b2bPrice != null && opt.b2bPrice !== ''
                    ? parseFloat(opt.b2bPrice)
                    : applyPct(opt.price),
                retailPrice: opt.price,
                discountApplied: discount
            }))
        }));

        let variationCombinations = Array.isArray(meta.variationCombinations) ? meta.variationCombinations : [];
        if (variationCombinations.length && isCorporate) {
            variationCombinations = variationCombinations.map((c) => {
                const retail = c.price != null ? parseFloat(c.price) : null;
                let b2b = c.b2bPrice != null && c.b2bPrice !== '' ? parseFloat(c.b2bPrice) : null;
                if ((b2b == null || Number.isNaN(b2b)) && retail != null && !Number.isNaN(retail)) {
                    b2b = applyPct(retail);
                }
                return { ...c, b2bPrice: b2b, retailPrice: retail };
            });
        }

        res.json({
            status: 'success',
            data: {
                isCorporate,
                discountPercent: discount,
                variations: b2bVariations,
                variationPricingMode: meta.variationPricingMode || 'option',
                variationCombinations
            }
        });
    } catch (err) {
        console.error('getB2BPrice error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

/** GST Report — orders with GST breakdown for a period */
exports.getGSTReport = async (req, res) => {
    try {
        const customerId = req.userDetails?.data?.id;
        if (!customerId) return res.status(401).json({ error: 'Unauthorized' });

        const { from, to, period } = req.query; // period: 'monthly' | 'quarterly'

        let startDate, endDate;
        if (from && to) {
            startDate = from;
            endDate = to;
        } else {
            const now = new Date();
            if (period === 'quarterly') {
                const q = Math.floor(now.getMonth() / 3);
                startDate = new Date(now.getFullYear(), q * 3, 1).toISOString().split('T')[0];
                endDate = new Date(now.getFullYear(), q * 3 + 3, 0).toISOString().split('T')[0];
            } else {
                // monthly default
                startDate = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
                endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
            }
        }

        const [orders] = await db.execute(
            `SELECT id, order_number, total_amount, payment_status, order_status, created_at,
                    product_title, quantity, total_price
             FROM orders
             WHERE customer_id=? AND DATE(created_at) BETWEEN ? AND ?
             ORDER BY created_at DESC`,
            [customerId, startDate, endDate]
        );

        const GST_RATE = 0.18; // 18% GST
        let totalTaxable = 0, totalGST = 0, totalAmount = 0;

        const rows = orders.map(o => {
            const amt = parseFloat(o.total_amount) || 0;
            const taxable = Math.round((amt / 1.18) * 100) / 100;
            const gst = Math.round((amt - taxable) * 100) / 100;
            totalTaxable += taxable;
            totalGST += gst;
            totalAmount += amt;
            return { ...o, taxable_amount: taxable, gst_amount: gst, gst_rate: '18%' };
        });

        res.json({
            status: 'success',
            data: {
                period: { from: startDate, to: endDate },
                orders: rows,
                summary: {
                    total_orders: rows.length,
                    total_taxable: Math.round(totalTaxable * 100) / 100,
                    total_gst: Math.round(totalGST * 100) / 100,
                    total_amount: Math.round(totalAmount * 100) / 100
                }
            }
        });
    } catch (err) {
        console.error('getGSTReport error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};
