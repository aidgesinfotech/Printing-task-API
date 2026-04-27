const db = require('./db');

async function initializeDatabase() {
    try {

        // Create superadmin_users table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS superadmin_users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                email VARCHAR(255) NOT NULL UNIQUE,
                password VARCHAR(255) NOT NULL,
                mobile VARCHAR(20),
                isActive TINYINT(1) DEFAULT 1,
                token TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);

        // Create brands table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS brands (
                id INT AUTO_INCREMENT PRIMARY KEY,
                brandName VARCHAR(255) NOT NULL,
                brandCode VARCHAR(50) NOT NULL UNIQUE,
                email VARCHAR(255),
                mobile VARCHAR(20),
                primaryColor VARCHAR(7) DEFAULT '#000000',
                whiteLogo TEXT,
                blackLogo TEXT,
                domain VARCHAR(255),
                settingsJson TEXT,
                isActive TINYINT(1) DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);

        // Check if settingsJson column exists in brands table
        const [brandsTableColumns] = await db.execute(`SHOW COLUMNS FROM brands`);
        const brandsColumnNames = brandsTableColumns.map(col => col.Field);

        if (!brandsColumnNames.includes('settingsJson')) {
            await db.execute(`ALTER TABLE brands ADD COLUMN settingsJson TEXT AFTER domain`);
        }

        // Create payment_settings table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS payment_settings (
                id INT AUTO_INCREMENT PRIMARY KEY,
                isRazorpayEnabled TINYINT(1) DEFAULT 0,
                razorpayKeyId VARCHAR(255),
                razorpayKeySecret VARCHAR(255),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);

        // Insert default payment settings if not exists
        const [paymentSettings] = await db.execute(`SELECT COUNT(*) as count FROM payment_settings`);
        if (paymentSettings[0].count === 0) {
            await db.execute(`
                INSERT INTO payment_settings (isRazorpayEnabled, razorpayKeyId, razorpayKeySecret)
                VALUES (0, 'YOUR_RAZORPAY_KEY_ID', 'YOUR_RAZORPAY_KEY_SECRET')
            `);
            console.log('⚠️  Payment settings created. Please update Razorpay keys in database.');
        }

        // Check if address and currency columns exist in brand_config table
        const [brandConfigTableColumns] = await db.execute(`SHOW COLUMNS FROM brand_config`);
        const brandConfigColumnNames = brandConfigTableColumns.map(col => col.Field);

        if (!brandConfigColumnNames.includes('address')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN address TEXT AFTER domain`);
        }

        if (!brandConfigColumnNames.includes('currency_symbol')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN currency_symbol VARCHAR(10) NULL AFTER address`);
        }

        if (!brandConfigColumnNames.includes('currency')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN currency VARCHAR(10) NULL AFTER currency_symbol`);
        }

        // ── Invoice / GST fields ──────────────────────────────
        if (!brandConfigColumnNames.includes('company_name')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN company_name VARCHAR(255) NULL AFTER currency`);
            console.log('Added company_name to brand_config');
        }
        if (!brandConfigColumnNames.includes('gst_number')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN gst_number VARCHAR(20) NULL AFTER company_name`);
            console.log('Added gst_number to brand_config');
        }
        if (!brandConfigColumnNames.includes('pan_number')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN pan_number VARCHAR(20) NULL AFTER gst_number`);
            console.log('Added pan_number to brand_config');
        }
        if (!brandConfigColumnNames.includes('invoice_prefix')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN invoice_prefix VARCHAR(20) NULL DEFAULT 'INV' AFTER pan_number`);
            console.log('Added invoice_prefix to brand_config');
        }
        if (!brandConfigColumnNames.includes('invoice_terms')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN invoice_terms TEXT NULL AFTER invoice_prefix`);
            console.log('Added invoice_terms to brand_config');
        }
        if (!brandConfigColumnNames.includes('invoice_footer_note')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN invoice_footer_note TEXT NULL AFTER invoice_terms`);
            console.log('Added invoice_footer_note to brand_config');
        }
        if (!brandConfigColumnNames.includes('bank_name')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN bank_name VARCHAR(255) NULL AFTER invoice_footer_note`);
        }
        if (!brandConfigColumnNames.includes('bank_account_number')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN bank_account_number VARCHAR(50) NULL AFTER bank_name`);
        }
        if (!brandConfigColumnNames.includes('bank_ifsc')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN bank_ifsc VARCHAR(20) NULL AFTER bank_account_number`);
        }
        if (!brandConfigColumnNames.includes('bank_account_name')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN bank_account_name VARCHAR(255) NULL AFTER bank_ifsc`);
        }

        // Check and add columns to users table for multi-tenancy
        const [usersTableColumns] = await db.execute(`SHOW COLUMNS FROM users`);
        const columnNames = usersTableColumns.map(col => col.Field);

        // First, add roleId column (for role-based access in ADMIN panel)
        if (!columnNames.includes('roleId')) {
            await db.execute(`ALTER TABLE users ADD COLUMN roleId INT NULL AFTER id`);
        }

        // Then, add userType column
        if (!columnNames.includes('userType')) {
            await db.execute(`ALTER TABLE users ADD COLUMN userType ENUM('SUPER_ADMIN','BRAND_USER') DEFAULT 'BRAND_USER' AFTER roleId`);
        }

        // Finally, add brandId column
        if (!columnNames.includes('brandId')) {
            await db.execute(`ALTER TABLE users ADD COLUMN brandId INT NULL AFTER userType`);
        }

        // Create page_categories table for CMS
        await db.execute(`
            CREATE TABLE IF NOT EXISTS page_categories (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                displayOrder INT DEFAULT 0,
                isActive TINYINT(1) DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);

        // Check if isActive column exists in pages table
        const [pagesTableColumns] = await db.execute(`SHOW COLUMNS FROM pages`);
        const pagesColumnNames = pagesTableColumns.map(col => col.Field);

        if (!pagesColumnNames.includes('isActive')) {
            await db.execute(`ALTER TABLE pages ADD COLUMN isActive TINYINT(1) DEFAULT 1 AFTER icon`);
        }

        // Create brand_roles table for brand-specific roles
        await db.execute(`
            CREATE TABLE IF NOT EXISTS brand_roles (
                id INT AUTO_INCREMENT PRIMARY KEY,
                brandId INT NOT NULL,
                name VARCHAR(255) NOT NULL,
                description TEXT,
                isActive TINYINT(1) DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (brandId) REFERENCES brands(id) ON DELETE CASCADE
            )
        `);

        // Create brand_permissions table for role-based permissions
        await db.execute(`
            CREATE TABLE IF NOT EXISTS brand_permissions (
                id INT AUTO_INCREMENT PRIMARY KEY,
                roleId INT NOT NULL,
                pageId INT NOT NULL,
                canView TINYINT(1) DEFAULT 0,
                canAdd TINYINT(1) DEFAULT 0,
                canEdit TINYINT(1) DEFAULT 0,
                canDelete TINYINT(1) DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (roleId) REFERENCES brand_roles(id) ON DELETE CASCADE,
                FOREIGN KEY (pageId) REFERENCES pages(pageId) ON DELETE CASCADE,
                UNIQUE KEY unique_role_page (roleId, pageId)
            )
        `);

        // Create unified permissions table for both ADMIN and SUPER ADMIN
        // Check if table exists and has correct schema
        try {
            await db.execute('SELECT id FROM permissions LIMIT 1');
        } catch (err) {
            if (err.code === 'ER_BAD_FIELD_ERROR') {
                await db.execute('DROP TABLE IF EXISTS permissions');
            }
            await db.execute(`
                CREATE TABLE IF NOT EXISTS permissions (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    roleId INT NOT NULL,
                    pageId INT NOT NULL,
                    canView TINYINT(1) DEFAULT 0,
                    canAdd TINYINT(1) DEFAULT 0,
                    canEdit TINYINT(1) DEFAULT 0,
                    canDelete TINYINT(1) DEFAULT 0,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    UNIQUE KEY unique_role_page (roleId, pageId)
                )
            `);
        }

        // Create product_images table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS product_images (
                id INT AUTO_INCREMENT PRIMARY KEY,
                productId INT NOT NULL,
                image VARCHAR(500) NOT NULL,
                sortOrder INT DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (productId) REFERENCES products(id) ON DELETE CASCADE
            )
        `);

        // Create contact_leads table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS contact_leads (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                email VARCHAR(255) NOT NULL,
                phone VARCHAR(20) NOT NULL,
                subject VARCHAR(255) NOT NULL,
                message TEXT NOT NULL,
                status ENUM('new', 'contacted', 'in-progress', 'closed') DEFAULT 'new',
                brandCode VARCHAR(50) DEFAULT 'default',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_brandCode (brandCode),
                INDEX idx_status (status),
                INDEX idx_created_at (created_at)
            )
        `);

        // Create product_categories table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS product_categories (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                image VARCHAR(500),
                isActive TINYINT(1) DEFAULT 1,
                sortOrder INT DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_isActive (isActive)
            )
        `);

        // Create product_types table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS product_types (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                categoryId INT NOT NULL,
                image VARCHAR(500),
                isActive TINYINT(1) DEFAULT 1,
                sortOrder INT DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (categoryId) REFERENCES product_categories(id) ON DELETE CASCADE,
                INDEX idx_categoryId (categoryId),
                INDEX idx_isActive (isActive)
            )
        `);

        // Create products table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS products (
                id INT AUTO_INCREMENT PRIMARY KEY,
                title VARCHAR(255) NOT NULL,
                categoryId INT NOT NULL,
                typeId INT NOT NULL,
                image VARCHAR(500),
                gallery TEXT,
                discountedPrice DECIMAL(10,2) DEFAULT 0,
                pack INT NOT NULL DEFAULT 1,
                variations TEXT,
                isFeatured TINYINT(1) DEFAULT 0,
                isActive TINYINT(1) DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (categoryId) REFERENCES product_categories(id) ON DELETE CASCADE,
                FOREIGN KEY (typeId) REFERENCES product_types(id) ON DELETE CASCADE,
                INDEX idx_categoryId (categoryId),
                INDEX idx_typeId (typeId),
                INDEX idx_isActive (isActive),
                INDEX idx_isFeatured (isFeatured)
            )
        `);

        // Create banners table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS banners (
                id INT AUTO_INCREMENT PRIMARY KEY,
                image VARCHAR(500) NOT NULL,
                redirectURL VARCHAR(500),
                isActive TINYINT(1) DEFAULT 1,
                sortOrder INT DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_isActive (isActive),
                INDEX idx_sortOrder (sortOrder)
            )
        `);

        // Create about_us table for CMS
        await db.execute(`
            CREATE TABLE IF NOT EXISTS about_us (
                id INT AUTO_INCREMENT PRIMARY KEY,
                sectionType ENUM('company', 'vision', 'mission', 'core_values', 'other') NOT NULL,
                title VARCHAR(255),
                description TEXT,
                image VARCHAR(500),
                sortOrder INT DEFAULT 0,
                isActive TINYINT(1) DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_sectionType (sectionType),
                INDEX idx_sortOrder (sortOrder),
                INDEX idx_isActive (isActive)
            )
        `);

        // Create hording_categories table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS hording_categories (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                image VARCHAR(500),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_name (name)
            )
        `);

        // Create hoardings table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS hoardings (
                id INT AUTO_INCREMENT PRIMARY KEY,
                thumbnail VARCHAR(500),
                name VARCHAR(255) NOT NULL,
                description TEXT,
                code VARCHAR(100) NOT NULL UNIQUE,
                price DECIMAL(10,2),
                state VARCHAR(255),
                city VARCHAR(255),
                location VARCHAR(500),
                size VARCHAR(100),
                facing VARCHAR(100),
                type VARCHAR(100),
                visibility VARCHAR(100),
                dailyfootfall INT,
                nearby VARCHAR(500),
                company VARCHAR(255),
                benefits TEXT,
                services TEXT,
                min_days INT NOT NULL DEFAULT 3,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_name (name),
                INDEX idx_code (code),
                INDEX idx_state (state),
                INDEX idx_city (city)
            )
        `);

        // Create bookings table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS bookings (
                id INT AUTO_INCREMENT PRIMARY KEY,
                hoardingId INT NOT NULL,
                customerId INT NULL,
                name VARCHAR(255) NOT NULL,
                company VARCHAR(255) NULL,
                address TEXT NULL,
                city VARCHAR(255) NULL,
                state VARCHAR(255) NULL,
                country VARCHAR(255) NULL,
                pincode VARCHAR(20) NULL,
                phone VARCHAR(30) NULL,
                email VARCHAR(255) NULL,
                notes TEXT NULL,
                totalDays INT NOT NULL DEFAULT 0,
                amount DECIMAL(12,2) NOT NULL DEFAULT 0,
                paymentStatus ENUM('Pending','Paid','Cancelled') DEFAULT 'Pending',
                startDate DATE NOT NULL,
                endDate DATE NOT NULL,
                razorpayOrderId VARCHAR(255) NULL,
                razorpayPaymentId VARCHAR(255) NULL,
                razorpaySignature VARCHAR(255) NULL,
                razorpayInvoiceUrl TEXT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_hoardingId (hoardingId),
                INDEX idx_customerId (customerId),
                INDEX idx_paymentStatus (paymentStatus),
                INDEX idx_created_at (created_at)
            )
        `);

        // Create customer_addresses table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS customer_addresses (
                id INT AUTO_INCREMENT PRIMARY KEY,
                customer_id INT NOT NULL,
                label VARCHAR(100) NOT NULL,
                full_name VARCHAR(255) NOT NULL,
                phone VARCHAR(20) NOT NULL,
                country VARCHAR(100) NOT NULL,
                state VARCHAR(100) NOT NULL,
                city VARCHAR(100) NOT NULL,
                address_line1 TEXT NOT NULL,
                address_line2 TEXT,
                zip_code VARCHAR(20) NOT NULL,
                is_default TINYINT DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
                INDEX idx_customer_id (customer_id),
                INDEX idx_is_default (is_default)
            )
        `);

        // ── ADD 4-LEVEL HIERARCHY COLUMNS TO PRODUCTS ────────────────────────
        const [productsTableColumns] = await db.execute(`SHOW COLUMNS FROM products`);
        const productsColumnNames = productsTableColumns.map(col => col.Field);

        if (!productsColumnNames.includes('sub_category_id')) {
            await db.execute(`ALTER TABLE products ADD COLUMN sub_category_id INT NULL AFTER categoryId`);
            console.log('Added sub_category_id to products');
        }
        if (!productsColumnNames.includes('sub_category_type_id')) {
            await db.execute(`ALTER TABLE products ADD COLUMN sub_category_type_id INT NULL AFTER sub_category_id`);
            console.log('Added sub_category_type_id to products');
        }
        if (!productsColumnNames.includes('sub_type_id')) {
            await db.execute(`ALTER TABLE products ADD COLUMN sub_type_id INT NULL AFTER sub_category_type_id`);
            console.log('Added sub_type_id to products');
        }
        if (!productsColumnNames.includes('mrp')) {
            await db.execute(`ALTER TABLE products ADD COLUMN mrp DECIMAL(10,2) NULL AFTER discountedPrice`);
            console.log('Added mrp column to products');
        }
        // Make typeId nullable (it was NOT NULL before, now optional)
        try {
            await db.execute(`ALTER TABLE products MODIFY COLUMN typeId INT NULL DEFAULT NULL`);
        } catch(e) { /* already nullable */ }

        // Check if Razorpay columns exist in bookings table
        const [bookingsTableColumns] = await db.execute(`SHOW COLUMNS FROM bookings`);
        const bookingsColumnNames = bookingsTableColumns.map(col => col.Field);

        if (!bookingsColumnNames.includes('razorpayOrderId')) {
            await db.execute(`ALTER TABLE bookings ADD COLUMN razorpayOrderId VARCHAR(255) NULL AFTER endDate`);
        }
        if (!bookingsColumnNames.includes('razorpayPaymentId')) {
            await db.execute(`ALTER TABLE bookings ADD COLUMN razorpayPaymentId VARCHAR(255) NULL AFTER razorpayOrderId`);
        }
        if (!bookingsColumnNames.includes('razorpaySignature')) {
            await db.execute(`ALTER TABLE bookings ADD COLUMN razorpaySignature VARCHAR(255) NULL AFTER razorpayPaymentId`);
        }
        if (!bookingsColumnNames.includes('razorpayInvoiceUrl')) {
            await db.execute(`ALTER TABLE bookings ADD COLUMN razorpayInvoiceUrl TEXT NULL AFTER razorpaySignature`);
        }

        // Check if min_days column exists in hoardings table
        const [hoardingsTableColumns] = await db.execute(`SHOW COLUMNS FROM hoardings`);
        const hoardingsColumnNames = hoardingsTableColumns.map(col => col.Field);
        if (!hoardingsColumnNames.includes('min_days')) {
            await db.execute(`ALTER TABLE hoardings ADD COLUMN min_days INT NOT NULL DEFAULT 3 AFTER services`);
        }
        if (!hoardingsColumnNames.includes('pricing_slabs')) {
            await db.execute(`ALTER TABLE hoardings ADD COLUMN pricing_slabs JSON NULL AFTER min_days`);
        }
        if (!hoardingsColumnNames.includes('extra_option_groups')) {
            await db.execute(`ALTER TABLE hoardings ADD COLUMN extra_option_groups JSON NULL AFTER pricing_slabs`);
        }
        if (!hoardingsColumnNames.includes('gallery')) {
            await db.execute(`ALTER TABLE hoardings ADD COLUMN gallery JSON NULL AFTER extra_option_groups`);
            console.log('Added gallery column to hoardings');
        }
        if (!hoardingsColumnNames.includes('google_location')) {
            await db.execute(`ALTER TABLE hoardings ADD COLUMN google_location TEXT NULL AFTER gallery`);
            console.log('Added google_location column to hoardings');
        }
        if (!hoardingsColumnNames.includes('mrp')) {
            await db.execute(`ALTER TABLE hoardings ADD COLUMN mrp DECIMAL(10,2) NULL AFTER price`);
            console.log('Added mrp column to hoardings');
        }

        // ── Corporate Customer fields on customers table ──────────────────
        const [custCols] = await db.execute(`SHOW COLUMNS FROM customers`);
        const custColNames = custCols.map(c => c.Field);

        if (!custColNames.includes('account_type')) {
            await db.execute(`ALTER TABLE customers ADD COLUMN account_type ENUM('individual','corporate') NOT NULL DEFAULT 'individual' AFTER name`);
            console.log('Added account_type to customers');
        }
        if (!custColNames.includes('company_name')) {
            await db.execute(`ALTER TABLE customers ADD COLUMN company_name VARCHAR(255) NULL AFTER account_type`);
        }
        if (!custColNames.includes('gst_number')) {
            await db.execute(`ALTER TABLE customers ADD COLUMN gst_number VARCHAR(20) NULL AFTER company_name`);
        }
        if (!custColNames.includes('credit_limit')) {
            await db.execute(`ALTER TABLE customers ADD COLUMN credit_limit DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER gst_number`);
        }
        if (!custColNames.includes('credit_used')) {
            await db.execute(`ALTER TABLE customers ADD COLUMN credit_used DECIMAL(12,2) NOT NULL DEFAULT 0 AFTER credit_limit`);
        }
        if (!custColNames.includes('custom_discount')) {
            await db.execute(`ALTER TABLE customers ADD COLUMN custom_discount DECIMAL(5,2) NOT NULL DEFAULT 0 COMMENT 'B2B discount % applied on all orders' AFTER credit_used`);
        }
        if (!custColNames.includes('is_corporate_approved')) {
            await db.execute(`ALTER TABLE customers ADD COLUMN is_corporate_approved TINYINT(1) NOT NULL DEFAULT 0 AFTER custom_discount`);
        }

        // Create orders table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS orders (
                id INT AUTO_INCREMENT PRIMARY KEY,
                order_number VARCHAR(50) NOT NULL UNIQUE,
                customer_id INT NOT NULL,
                total_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
                payment_status ENUM('pending', 'paid', 'failed', 'refunded') DEFAULT 'pending',
                order_status ENUM('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled') DEFAULT 'pending',
                razorpay_order_id VARCHAR(255),
                razorpay_payment_id VARCHAR(255),
                shipping_address TEXT,
                billing_address TEXT,
                customer_name VARCHAR(255),
                customer_email VARCHAR(255),
                customer_phone VARCHAR(20),
                notes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_customer_id (customer_id),
                INDEX idx_order_number (order_number),
                INDEX idx_order_status (order_status),
                INDEX idx_payment_status (payment_status),
                INDEX idx_created_at (created_at)
            )
        `);

        // Create order_items table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS order_items (
                id INT AUTO_INCREMENT PRIMARY KEY,
                order_id INT NOT NULL,
                product_id INT NOT NULL,
                product_title VARCHAR(255),
                product_image VARCHAR(500),
                quantity INT NOT NULL DEFAULT 1,
                pack_size INT NOT NULL DEFAULT 1,
                total_items INT NOT NULL DEFAULT 1,
                price_per_item DECIMAL(10,2) NOT NULL DEFAULT 0,
                total_price DECIMAL(10,2) NOT NULL DEFAULT 0,
                variations TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
                INDEX idx_order_id (order_id),
                INDEX idx_product_id (product_id)
            )
        `);

        // Ensure design_studio_designs table exists
        await createDesignStudioDesignsTable();

        // Ensure design_studio_templates table exists
        await createDesignStudioTemplatesTable();

        // Create customer_wallet_deposits table for wallet system
        await createCustomerWalletDepositsTable();

        // Create complaints tables for customer support
        await createComplaintsTable();
        await createComplaintMessagesTable();

        // Check if wallet_balance column exists in customers table
        const [customersTableColumns] = await db.execute(`SHOW COLUMNS FROM customers`);
        const customersColumnNames = customersTableColumns.map(col => col.Field);
        if (!customersColumnNames.includes('wallet_balance')) {
            await db.execute(`ALTER TABLE customers ADD COLUMN wallet_balance DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER isActive`);
        }

    } catch (error) {
        console.error('Database initialization failed:', error);
        throw error;
    }
}

async function createDesignStudioDesignsTable() {
    try {
        const sql = `
            CREATE TABLE IF NOT EXISTS design_studio_designs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                customerId INT NOT NULL,
                name VARCHAR(255) NOT NULL,
                categoryId INT NULL,
                widthPx INT NOT NULL,
                heightPx INT NOT NULL,
                bleedPx INT NOT NULL DEFAULT 12,
                safeMarginPx INT NOT NULL DEFAULT 20,
                backgroundColor VARCHAR(32) DEFAULT '#ffffff',
                backgroundImage TEXT NULL,
                elementsJson LONGTEXT NOT NULL,
                version INT NOT NULL DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_customerId (customerId),
                INDEX idx_categoryId (categoryId),
                INDEX idx_updated_at (updated_at)
            )
        `;

        await db.execute(sql);
        console.log('design_studio_designs table ensured');
    } catch (error) {
        console.error('Error creating design_studio_designs table:', error);
        throw error;
    }
}

async function createDesignStudioTemplatesTable() {
    try {
        const sql = `
            CREATE TABLE IF NOT EXISTS design_studio_templates (
                id INT AUTO_INCREMENT PRIMARY KEY,
                title VARCHAR(255) NOT NULL,
                type ENUM('FREE','PAID') NOT NULL DEFAULT 'FREE',
                price DECIMAL(10,2) NULL,
                thumbnailUrl VARCHAR(500) NULL,
                data LONGTEXT NOT NULL,
                categoryId INT NULL,
                isFeatured TINYINT(1) NOT NULL DEFAULT 0,
                isActive TINYINT(1) NOT NULL DEFAULT 1,
                createdBy INT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_categoryId (categoryId),
                INDEX idx_type (type),
                INDEX idx_isFeatured (isFeatured),
                INDEX idx_isActive (isActive),
                INDEX idx_created_at (created_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `;

        await db.execute(sql);
        // Ensure new columns exist for older databases
        const [cols] = await db.execute(`SHOW COLUMNS FROM design_studio_templates`);
        const names = (cols || []).map(c => c.Field);
        if (!names.includes('thumbnailUrl')) {
            await db.execute(`ALTER TABLE design_studio_templates ADD COLUMN thumbnailUrl VARCHAR(500) NULL AFTER price`);
        }
        console.log('design_studio_templates table ensured');
    } catch (error) {
        console.error('Error creating design_studio_templates table:', error);
        throw error;
    }
}

async function createCustomerWalletDepositsTable() {
    try {
        const sql = `
            CREATE TABLE IF NOT EXISTS customer_wallet_deposits (
                id INT AUTO_INCREMENT PRIMARY KEY,
                customer_id INT NOT NULL,
                amount DECIMAL(10,2) NOT NULL,
                razorpay_order_id VARCHAR(255),
                razorpay_payment_id VARCHAR(255),
                razorpay_signature VARCHAR(255),
                status ENUM('pending', 'completed', 'failed', 'refunded') DEFAULT 'pending',
                notes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
                INDEX idx_customer_id (customer_id),
                INDEX idx_status (status),
                INDEX idx_created_at (created_at)
            )
        `;
        await db.execute(sql);
        console.log('customer_wallet_deposits table ensured');
    } catch (error) {
        console.error('Error creating customer_wallet_deposits table:', error);
        throw error;
    }
}

async function createComplaintsTable() {
    try {
        const sql = `
            CREATE TABLE IF NOT EXISTS complaints (
                id INT AUTO_INCREMENT PRIMARY KEY,
                customer_id INT NOT NULL,
                title VARCHAR(255) NOT NULL,
                description TEXT NOT NULL,
                status ENUM('open', 'in-progress', 'resolved', 'closed') DEFAULT 'open',
                priority ENUM('low', 'medium', 'high') DEFAULT 'medium',
                category VARCHAR(100),
                admin_notes TEXT,
                resolved_at TIMESTAMP NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
                INDEX idx_customer_id (customer_id),
                INDEX idx_status (status),
                INDEX idx_priority (priority),
                INDEX idx_created_at (created_at)
            )
        `;
        await db.execute(sql);
        console.log('complaints table ensured');
    } catch (error) {
        console.error('Error creating complaints table:', error);
        throw error;
    }
}

async function createComplaintMessagesTable() {
    try {
        const sql = `
            CREATE TABLE IF NOT EXISTS complaint_messages (
                id INT AUTO_INCREMENT PRIMARY KEY,
                complaint_id INT NOT NULL,
                sender_type ENUM('customer', 'admin') NOT NULL,
                sender_id INT NOT NULL,
                sender_name VARCHAR(255) NOT NULL,
                message TEXT NOT NULL,
                is_read TINYINT(1) DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE,
                INDEX idx_complaint_id (complaint_id),
                INDEX idx_sender_type (sender_type),
                INDEX idx_created_at (created_at)
            )
        `;
        await db.execute(sql);
        console.log('complaint_messages table ensured');
    } catch (error) {
        console.error('Error creating complaint_messages table:', error);
        throw error;
    }
}

module.exports = initializeDatabase;
