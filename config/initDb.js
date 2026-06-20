const db = require('./db');

async function initializeDatabase() {
    if (process.env.SKIP_DB_INIT === 'true' || process.env.SKIP_DB_INIT === '1') {
        return;
    }

    // Fresh VPS install: allow tables in any order; FK order still kept for clarity.
    await db.execute('SET FOREIGN_KEY_CHECKS = 0');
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

        // Create brand_config table (must exist before column checks below)
        await db.execute(`
            CREATE TABLE IF NOT EXISTS brand_config (
                id INT AUTO_INCREMENT PRIMARY KEY,
                brandId INT NOT NULL,
                logo VARCHAR(255),
                whiteLogo TEXT,
                blackLogo TEXT,
                favicon TEXT,
                primaryColor VARCHAR(50),
                twitterURL VARCHAR(255),
                youtubeURL VARCHAR(255),
                instagramURL VARCHAR(255),
                facebookURL VARCHAR(255),
                mobile VARCHAR(20),
                email VARCHAR(255),
                domain VARCHAR(255),
                address TEXT,
                currency_symbol VARCHAR(10),
                currency VARCHAR(10),
                company_name VARCHAR(255),
                gst_number VARCHAR(20),
                pan_number VARCHAR(20),
                invoice_prefix VARCHAR(20) DEFAULT 'INV',
                invoice_terms TEXT,
                invoice_footer_note TEXT,
                bank_name VARCHAR(255),
                bank_account_number VARCHAR(50),
                bank_ifsc VARCHAR(20),
                bank_account_name VARCHAR(255),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (brandId) REFERENCES brands(id) ON DELETE CASCADE
            )
        `);

        // Create roles table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS roles (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                description TEXT,
                isActive TINYINT(1) DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);

        // Create pages table (used for permissions)
        await db.execute(`
            CREATE TABLE IF NOT EXISTS pages (
                pageId INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                slug VARCHAR(255),
                icon VARCHAR(100),
                isActive TINYINT(1) DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);

        // Create users table (admin panel users)
        await db.execute(`
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                roleId INT NULL,
                userType ENUM('SUPER_ADMIN','BRAND_USER') DEFAULT 'BRAND_USER',
                brandId INT NULL,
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

        // Create customers table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS customers (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                email VARCHAR(255) NOT NULL UNIQUE,
                mobile VARCHAR(20),
                password VARCHAR(255),
                address TEXT,
                city VARCHAR(100),
                state VARCHAR(100),
                zipCode VARCHAR(20),
                country VARCHAR(100),
                brandId INT NOT NULL,
                isActive TINYINT DEFAULT 1,
                wallet_balance DECIMAL(10,2) NOT NULL DEFAULT 0.00,
                account_type ENUM('individual','corporate') NOT NULL DEFAULT 'individual',
                company_name VARCHAR(255) NULL,
                gst_number VARCHAR(20) NULL,
                credit_limit DECIMAL(12,2) NOT NULL DEFAULT 0,
                credit_used DECIMAL(12,2) NOT NULL DEFAULT 0,
                custom_discount DECIMAL(5,2) NOT NULL DEFAULT 0,
                is_corporate_approved TINYINT(1) NOT NULL DEFAULT 0,
                token TEXT,
                otp VARCHAR(10),
                otp_expires_at TIMESTAMP NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (brandId) REFERENCES brands(id) ON DELETE CASCADE,
                INDEX idx_brandId (brandId),
                INDEX idx_email (email),
                INDEX idx_isActive (isActive)
            )
        `);

        // Create files table (for FTP uploads)
        await db.execute(`
            CREATE TABLE IF NOT EXISTS files (
                id INT AUTO_INCREMENT PRIMARY KEY,
                url TEXT NOT NULL,
                directory VARCHAR(500),
                customerId INT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_directory (directory(255)),
                INDEX idx_customerId (customerId)
            )
        `);

        // Create vendors table
        await db.execute(`
            CREATE TABLE IF NOT EXISTS vendors (
                id INT AUTO_INCREMENT PRIMARY KEY,
                brandId INT NOT NULL,
                name VARCHAR(255) NOT NULL,
                email VARCHAR(255) NOT NULL,
                password VARCHAR(255),
                mobile VARCHAR(20),
                companyName VARCHAR(255),
                gstNumber VARCHAR(20),
                panNumber VARCHAR(20),
                address TEXT,
                city VARCHAR(100),
                state VARCHAR(100),
                zipCode VARCHAR(20),
                country VARCHAR(100),
                bankName VARCHAR(255),
                accountNumber VARCHAR(50),
                ifscCode VARCHAR(20),
                servicesOffered TEXT,
                equipment TEXT,
                isActive TINYINT(1) DEFAULT 1,
                approvalStatus ENUM('pending','approved','rejected','suspended') DEFAULT 'pending',
                wallet_balance DECIMAL(12,2) NOT NULL DEFAULT 0,
                rating DECIMAL(3,2) DEFAULT 0,
                token TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (brandId) REFERENCES brands(id) ON DELETE CASCADE,
                INDEX idx_brandId (brandId),
                INDEX idx_email (email),
                INDEX idx_approvalStatus (approvalStatus)
            )
        `);

        const [brandConfigTableColumns] = await db.execute(`SHOW COLUMNS FROM brand_config`);
        const brandConfigColumnNames = brandConfigTableColumns.map(col => col.Field);

        if (!brandConfigColumnNames.includes('whiteLogo')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN whiteLogo TEXT AFTER logo`);
        }
        if (!brandConfigColumnNames.includes('blackLogo')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN blackLogo TEXT AFTER whiteLogo`);
        }
        if (!brandConfigColumnNames.includes('favicon')) {
            await db.execute(`ALTER TABLE brand_config ADD COLUMN favicon TEXT AFTER blackLogo`);
        }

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
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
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

        // Create product_images table (after products — FK dependency)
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
        if (!productsColumnNames.includes('flow_type')) {
            await db.execute(`ALTER TABLE products ADD COLUMN flow_type VARCHAR(32) NOT NULL DEFAULT 'ready_made' AFTER pack`);
            console.log('Added flow_type to products');
        }
        if (!productsColumnNames.includes('meta')) {
            await db.execute(`ALTER TABLE products ADD COLUMN meta TEXT NULL AFTER flow_type`);
            console.log('Added meta to products');
        }
        if (!productsColumnNames.includes('description')) {
            await db.execute(`ALTER TABLE products ADD COLUMN description TEXT NULL AFTER title`);
            console.log('Added description to products');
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

        await migrateOrdersCancelFlow();
        await migrateOrderFlowV2();
        await migrateWalletTransactionMeta();
        await createRadioInfluencerModuleTables();
        await migrateExtendedBookingColumns();
        await migratePaymentSplitColumns();
        await migrateCouponCodesModule();
        await migrateAiIntegrationModule();
        await migrateDesignAiChatsModule();
        await migrateProductCategoriesStudioFields();
        await migrateDesignStudioDesignsStudioMode();
        const migrateSingleCompany = require('./migrateSingleCompany');
        await migrateSingleCompany();
        const ensureSuperAdminRole = require('./ensureSuperAdminRole');
        await ensureSuperAdminRole();
        const migrateUnifiedRoles = require('./migrateUnifiedRoles');
        await migrateUnifiedRoles();

        console.log('Database initialization complete');
    } catch (error) {
        console.error('Database initialization failed:', error);
        throw error;
    } finally {
        try {
            await db.execute('SET FOREIGN_KEY_CHECKS = 1');
        } catch (_) {
            /* pool may be closing */
        }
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

async function migrateOrdersCancelFlow() {
    try {
        const [orderCols] = await db.execute(`SHOW COLUMNS FROM orders`);
        const orderFields = orderCols.map((c) => c.Field);

        if (!orderFields.includes('cancel_reason')) {
            await db.execute(`ALTER TABLE orders ADD COLUMN cancel_reason TEXT NULL`);
        }
        if (!orderFields.includes('status_before_cancel')) {
            await db.execute(`ALTER TABLE orders ADD COLUMN status_before_cancel INT NULL`);
        }
        if (!orderFields.includes('cancel_requested_at')) {
            await db.execute(`ALTER TABLE orders ADD COLUMN cancel_requested_at TIMESTAMP NULL`);
        }
        if (!orderFields.includes('wallet_refunded')) {
            await db.execute(`ALTER TABLE orders ADD COLUMN wallet_refunded TINYINT(1) NOT NULL DEFAULT 0`);
        }

        const [depositCols] = await db.execute(`SHOW COLUMNS FROM customer_wallet_deposits`);
        const depositFields = depositCols.map((c) => c.Field);
        if (!depositFields.includes('order_id')) {
            await db.execute(`ALTER TABLE customer_wallet_deposits ADD COLUMN order_id INT NULL AFTER customer_id`);
        }
        if (!depositFields.includes('transaction_type')) {
            await db.execute(
                `ALTER TABLE customer_wallet_deposits ADD COLUMN transaction_type ENUM('deposit','refund') NOT NULL DEFAULT 'deposit' AFTER order_id`
            );
        }
    } catch (error) {
        console.error('migrateOrdersCancelFlow failed:', error.message);
    }
}

/** Migrate legacy 7-step status IDs to new 13-step printing flow (runs once per row). */
async function migrateOrderFlowV2() {
    try {
        const [orderCols] = await db.execute(`SHOW COLUMNS FROM orders`);
        const orderFields = orderCols.map((c) => c.Field);

        if (!orderFields.includes('order_flow_version')) {
            await db.execute(
                `ALTER TABLE orders ADD COLUMN order_flow_version TINYINT NOT NULL DEFAULT 2 COMMENT '1=legacy 7-step, 2=13-step flow'`
            );
            await db.execute(`UPDATE orders SET order_flow_version = 1`);
        }

        const [rows] = await db.execute(
            `SELECT COUNT(*) AS cnt FROM orders WHERE order_flow_version = 1`
        );
        const legacyCount = Number(rows[0]?.cnt || 0);
        if (!legacyCount) {
            return;
        }

        await db.execute(`
            UPDATE orders SET order_status = CASE order_status
                WHEN 1 THEN 2
                WHEN 2 THEN 4
                WHEN 3 THEN 5
                WHEN 4 THEN 9
                WHEN 5 THEN 10
                WHEN 6 THEN 13
                WHEN 7 THEN 11
                ELSE order_status
            END
            WHERE order_flow_version = 1
        `);

        await db.execute(`
            UPDATE orders SET status_before_cancel = CASE status_before_cancel
                WHEN 1 THEN 2
                WHEN 2 THEN 4
                WHEN 3 THEN 5
                WHEN 4 THEN 9
                WHEN 5 THEN 10
                WHEN 6 THEN 13
                WHEN 7 THEN 11
                ELSE status_before_cancel
            END
            WHERE order_flow_version = 1 AND status_before_cancel IS NOT NULL
        `);

        await db.execute(`UPDATE orders SET order_flow_version = 2 WHERE order_flow_version = 1`);

        console.log(`migrateOrderFlowV2: migrated ${legacyCount} orders to 13-step flow`);
    } catch (error) {
        console.error('migrateOrderFlowV2 failed:', error.message);
    }
}

async function migrateWalletTransactionMeta() {
    try {
        const [depositCols] = await db.execute(`SHOW COLUMNS FROM customer_wallet_deposits`);
        const depositFields = depositCols.map((c) => c.Field);

        if (!depositFields.includes('order_id')) {
            await db.execute(`ALTER TABLE customer_wallet_deposits ADD COLUMN order_id INT NULL AFTER customer_id`);
        }
        if (!depositFields.includes('transaction_type')) {
            await db.execute(
                `ALTER TABLE customer_wallet_deposits ADD COLUMN transaction_type ENUM('deposit','refund','order_payment','adjustment') NOT NULL DEFAULT 'deposit' AFTER order_id`
            );
        } else {
            try {
                await db.execute(
                    `ALTER TABLE customer_wallet_deposits MODIFY COLUMN transaction_type ENUM('deposit','refund','order_payment','adjustment') NOT NULL DEFAULT 'deposit'`
                );
            } catch (e) {
                // ignore if already extended
            }
        }
        if (!depositFields.includes('entry_type')) {
            await db.execute(
                `ALTER TABLE customer_wallet_deposits ADD COLUMN entry_type ENUM('credit','debit') NOT NULL DEFAULT 'credit' AFTER transaction_type`
            );
        }
        if (!depositFields.includes('reason')) {
            await db.execute(
                `ALTER TABLE customer_wallet_deposits ADD COLUMN reason VARCHAR(255) NULL AFTER entry_type`
            );
        }
        if (!depositFields.includes('reference_label')) {
            await db.execute(
                `ALTER TABLE customer_wallet_deposits ADD COLUMN reference_label VARCHAR(120) NULL AFTER reason`
            );
        }
    } catch (error) {
        console.error('migrateWalletTransactionMeta failed:', error.message);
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

/** wallet_amount_paid + gateway_amount_paid + payment_method on payable entities */
async function ensureColumn(table, column, ddl) {
    try {
        const [cols] = await db.execute(`SHOW COLUMNS FROM \`${table}\``);
        if (!cols.some((c) => c.Field === column)) {
            await db.execute(`ALTER TABLE \`${table}\` ADD COLUMN ${column} ${ddl}`);
            console.log(`Added ${table}.${column}`);
        }
    } catch (err) {
        console.warn(`ensureColumn(${table}.${column}):`, err.message);
    }
}

/** radio_ads, influencers + booking tables (full schema for wallet/coupon/services) */
async function createRadioInfluencerModuleTables() {
    try {
        await db.execute(`
            CREATE TABLE IF NOT EXISTS radio_ads (
                id INT PRIMARY KEY AUTO_INCREMENT,
                thumbnail VARCHAR(500) NULL,
                name VARCHAR(255) NOT NULL,
                description TEXT NULL,
                code VARCHAR(100) NOT NULL UNIQUE,
                station_name VARCHAR(255) NOT NULL,
                city VARCHAR(255) NULL,
                state VARCHAR(255) NULL,
                frequency VARCHAR(50) NULL,
                language VARCHAR(100) NULL,
                ad_type ENUM('Jingle','RJ Mention','Spot Ad','Contest','Sponsorship') DEFAULT 'Spot Ad',
                duration_seconds INT DEFAULT 30,
                price_per_second DECIMAL(10,2) DEFAULT 0,
                min_billing DECIMAL(12,2) DEFAULT 0,
                prime_time_rate DECIMAL(10,2) DEFAULT 0,
                normal_time_rate DECIMAL(10,2) DEFAULT 0,
                reach INT DEFAULT 0,
                listeners_per_day INT DEFAULT 0,
                city_rank INT NULL DEFAULT NULL,
                benefits JSON NULL,
                isActive TINYINT(1) DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);

        await db.execute(`
            CREATE TABLE IF NOT EXISTS radio_ad_bookings (
                id INT PRIMARY KEY AUTO_INCREMENT,
                radioAdId INT NOT NULL,
                customerId INT NULL,
                name VARCHAR(255) NOT NULL,
                company VARCHAR(255) NULL,
                phone VARCHAR(20) NULL,
                email VARCHAR(150) NULL,
                address TEXT NULL,
                city VARCHAR(100) NULL,
                state VARCHAR(100) NULL,
                country VARCHAR(100) NULL,
                pincode VARCHAR(20) NULL,
                notes TEXT NULL,
                ad_type VARCHAR(100) NULL,
                duration_seconds INT DEFAULT 30,
                total_spots INT DEFAULT 1,
                amount DECIMAL(12,2) DEFAULT 0,
                script_files JSON NULL,
                audio_files JSON NULL,
                startDate DATE NULL,
                endDate DATE NULL,
                paymentStatus ENUM('Pending','Paid','Cancelled') DEFAULT 'Pending',
                booking_status VARCHAR(50) DEFAULT 'order_received',
                status_history JSON NULL,
                razorpayOrderId VARCHAR(255) NULL,
                razorpayPaymentId VARCHAR(255) NULL,
                razorpaySignature VARCHAR(500) NULL,
                wallet_amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0,
                gateway_amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0,
                payment_method VARCHAR(20) NULL,
                coupon_id INT NULL,
                coupon_code VARCHAR(64) NULL,
                coupon_discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_radioAdId (radioAdId),
                INDEX idx_customerId (customerId)
            )
        `);

        await db.execute(`
            CREATE TABLE IF NOT EXISTS influencers (
                id INT PRIMARY KEY AUTO_INCREMENT,
                thumbnail VARCHAR(500) NULL,
                name VARCHAR(255) NOT NULL,
                description TEXT NULL,
                code VARCHAR(100) NOT NULL UNIQUE,
                platform ENUM('Instagram','YouTube','Facebook','Twitter','LinkedIn','TikTok','Other') DEFAULT 'Instagram',
                username VARCHAR(255) NULL,
                category VARCHAR(255) NULL,
                city VARCHAR(255) NULL,
                state VARCHAR(255) NULL,
                gender ENUM('Male','Female','Other') DEFAULT 'Male',
                influencer_type ENUM('Nano','Micro','Macro','Mega') DEFAULT 'Micro',
                followers INT DEFAULT 0,
                avg_likes INT DEFAULT 0,
                avg_comments INT DEFAULT 0,
                avg_reel_plays INT DEFAULT 0,
                engagement_rate DECIMAL(5,2) DEFAULT 0,
                price_per_post DECIMAL(12,2) DEFAULT 0,
                price_per_reel DECIMAL(12,2) DEFAULT 0,
                price_per_story DECIMAL(12,2) DEFAULT 0,
                price_per_video DECIMAL(12,2) DEFAULT 0,
                benefits JSON NULL,
                isActive TINYINT(1) DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);

        await db.execute(`
            CREATE TABLE IF NOT EXISTS influencer_bookings (
                id INT PRIMARY KEY AUTO_INCREMENT,
                influencerId INT NOT NULL,
                customerId INT NULL,
                name VARCHAR(255) NOT NULL,
                company VARCHAR(255) NULL,
                phone VARCHAR(20) NULL,
                email VARCHAR(150) NULL,
                address TEXT NULL,
                city VARCHAR(100) NULL,
                state VARCHAR(100) NULL,
                country VARCHAR(100) NULL,
                pincode VARCHAR(20) NULL,
                notes TEXT NULL,
                content_type VARCHAR(50) DEFAULT 'Post',
                quantity INT DEFAULT 1,
                amount DECIMAL(12,2) DEFAULT 0,
                brief_files JSON NULL,
                services JSON NULL,
                startDate DATE NULL,
                endDate DATE NULL,
                paymentStatus ENUM('Pending','Paid','Cancelled') DEFAULT 'Pending',
                booking_status VARCHAR(50) DEFAULT 'order_received',
                status_history JSON NULL,
                razorpayOrderId VARCHAR(255) NULL,
                razorpayPaymentId VARCHAR(255) NULL,
                razorpaySignature VARCHAR(500) NULL,
                wallet_amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0,
                gateway_amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0,
                payment_method VARCHAR(20) NULL,
                coupon_id INT NULL,
                coupon_code VARCHAR(64) NULL,
                coupon_discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_influencerId (influencerId),
                INDEX idx_customerId (customerId)
            )
        `);

        const [radioCols] = await db.execute('SHOW COLUMNS FROM radio_ads');
        const radioFields = radioCols.map((c) => c.Field);
        if (!radioFields.includes('city_rank')) {
            await db.execute(
                'ALTER TABLE radio_ads ADD COLUMN city_rank INT NULL DEFAULT NULL AFTER listeners_per_day'
            );
            console.log('radio_ads.city_rank column added');
        }

        console.log('radio/influencer module tables ensured');
    } catch (err) {
        console.warn('createRadioInfluencerModuleTables:', err.message);
    }
}

/** Backfill columns on existing booking tables (hoarding, radio, influencer). */
async function migrateExtendedBookingColumns() {
    const hoardingBookingCols = [
        ['base_amount', 'DECIMAL(12,2) NOT NULL DEFAULT 0'],
        ['extras_amount', 'DECIMAL(12,2) NOT NULL DEFAULT 0'],
        ['selected_extras', 'JSON NULL'],
        ['price_per_day', 'DECIMAL(10,2) NOT NULL DEFAULT 0'],
        ['design_files', 'JSON NULL']
    ];
    for (const [col, ddl] of hoardingBookingCols) {
        await ensureColumn('bookings', col, ddl);
    }

    const radioCols = [
        ['booking_status', "VARCHAR(50) NOT NULL DEFAULT 'order_received'"],
        ['status_history', 'JSON NULL']
    ];
    for (const [col, ddl] of radioCols) {
        await ensureColumn('radio_ad_bookings', col, ddl);
    }

    const influencerCols = [
        ['services', 'JSON NULL'],
        ['booking_status', "VARCHAR(50) NOT NULL DEFAULT 'order_received'"],
        ['status_history', 'JSON NULL']
    ];
    for (const [col, ddl] of influencerCols) {
        await ensureColumn('influencer_bookings', col, ddl);
    }

    // content_type as VARCHAR supports Post, Reel, Story, Video, Live, Package
    try {
        const [cols] = await db.execute('SHOW COLUMNS FROM influencer_bookings LIKE \'content_type\'');
        if (cols.length && String(cols[0].Type || '').startsWith('enum')) {
            await db.execute(
                'ALTER TABLE influencer_bookings MODIFY COLUMN content_type VARCHAR(50) DEFAULT \'Post\''
            );
            console.log('influencer_bookings.content_type widened to VARCHAR');
        }
    } catch (err) {
        console.warn('migrateExtendedBookingColumns content_type:', err.message);
    }
}

async function migratePaymentSplitColumns() {
    const tables = ['orders', 'bookings', 'radio_ad_bookings', 'influencer_bookings'];
    for (const table of tables) {
        try {
            const [cols] = await db.execute(`SHOW COLUMNS FROM ${table}`);
            const fields = cols.map((c) => c.Field);
            if (!fields.includes('wallet_amount_paid')) {
                await db.execute(
                    `ALTER TABLE ${table} ADD COLUMN wallet_amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0`
                );
            }
            if (!fields.includes('gateway_amount_paid')) {
                await db.execute(
                    `ALTER TABLE ${table} ADD COLUMN gateway_amount_paid DECIMAL(12,2) NOT NULL DEFAULT 0`
                );
            }
            if (!fields.includes('payment_method')) {
                await db.execute(
                    `ALTER TABLE ${table} ADD COLUMN payment_method VARCHAR(20) NULL DEFAULT NULL`
                );
            }
        } catch (err) {
            console.warn(`migratePaymentSplitColumns(${table}):`, err.message);
        }
    }
}

async function migrateCouponCodesModule() {
    try {
        await db.execute(`
            CREATE TABLE IF NOT EXISTS coupon_codes (
                id INT AUTO_INCREMENT PRIMARY KEY,
                title VARCHAR(255) NOT NULL,
                code VARCHAR(64) NOT NULL,
                discount_type ENUM('percentage','flat') NOT NULL DEFAULT 'percentage',
                discount_value DECIMAL(12,2) NOT NULL DEFAULT 0,
                applies_to ENUM('all','products','design_purchase','hoardings','radio','influencers') NOT NULL DEFAULT 'all',
                per_user_limit ENUM('once','unlimited') NOT NULL DEFAULT 'once',
                max_uses_total INT NULL,
                uses_count INT NOT NULL DEFAULT 0,
                min_order_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
                max_discount_amount DECIMAL(12,2) NULL,
                valid_from DATETIME NULL,
                valid_until DATETIME NULL,
                is_active TINYINT(1) NOT NULL DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                UNIQUE KEY uk_coupon_code (code)
            )
        `);
        await db.execute(`
            CREATE TABLE IF NOT EXISTS coupon_redemptions (
                id INT AUTO_INCREMENT PRIMARY KEY,
                coupon_id INT NOT NULL,
                customer_id INT NOT NULL,
                entity_type ENUM('order','booking','radio_booking','influencer_booking') NOT NULL,
                entity_id INT NOT NULL,
                discount_amount DECIMAL(12,2) NOT NULL,
                code_snapshot VARCHAR(64) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_coupon_customer (coupon_id, customer_id),
                INDEX idx_entity (entity_type, entity_id),
                INDEX idx_customer (customer_id)
            )
        `);
    } catch (err) {
        console.warn('migrateCouponCodesModule tables:', err.message);
    }

    const tables = ['orders', 'bookings', 'radio_ad_bookings', 'influencer_bookings'];
    for (const table of tables) {
        try {
            const [cols] = await db.execute(`SHOW COLUMNS FROM ${table}`);
            const fields = cols.map((c) => c.Field);
            if (!fields.includes('coupon_id')) {
                await db.execute(`ALTER TABLE ${table} ADD COLUMN coupon_id INT NULL DEFAULT NULL`);
            }
            if (!fields.includes('coupon_code')) {
                await db.execute(`ALTER TABLE ${table} ADD COLUMN coupon_code VARCHAR(64) NULL DEFAULT NULL`);
            }
            if (!fields.includes('coupon_discount_amount')) {
                await db.execute(
                    `ALTER TABLE ${table} ADD COLUMN coupon_discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0`
                );
            }
        } catch (err) {
            console.warn(`migrateCouponCodesModule(${table}):`, err.message);
        }
    }
}

async function seedAiConfigurationPages() {
    let categoryId = null;
    const [cats] = await db.execute(
        `SELECT id FROM page_categories WHERE name = 'AI Configuration' LIMIT 1`
    );
    if (cats.length) {
        categoryId = cats[0].id;
    } else {
        const [orderRow] = await db.execute(
            `SELECT COALESCE(MAX(displayOrder), 0) + 1 AS nextOrder FROM page_categories`
        );
        const [insCat] = await db.execute(
            `INSERT INTO page_categories (name, displayOrder, isActive, created_at, updated_at)
             VALUES ('AI Configuration', ?, 1, NOW(), NOW())`,
            [orderRow[0]?.nextOrder || 99]
        );
        categoryId = insCat.insertId;
    }

    const [legacyPages] = await db.execute(
        `SELECT pageId FROM pages
         WHERE url IN ('ai-integration', '/ai-integration')
            OR LOWER(TRIM(pagename)) = 'ai integration'`
    );
    for (const row of legacyPages) {
        await db.execute('DELETE FROM permissions WHERE pageId = ?', [row.pageId]);
        await db.execute('DELETE FROM pages WHERE pageId = ?', [row.pageId]);
    }

    const aiPages = [
        ['AI Credentials', 1, 'ai-credentials', 'key'],
        ['AI Usage Report', 2, 'ai-usage-report', 'chart-line'],
        ['AI Customer Usage', 3, 'ai-customer-usage', 'users'],
        ['AI Audit Log', 4, 'ai-audit-log', 'clipboard-list']
    ];

    const { getSuperAdminRole, syncSuperAdminPermissionForPage } = require('../utils/superAdminRole');
    const superRole = await getSuperAdminRole();

    for (const [pagename, displayorder, url, icon] of aiPages) {
        const [existing] = await db.execute(`SELECT pageId FROM pages WHERE url = ? LIMIT 1`, [url]);
        let pageId;
        if (existing.length) {
            pageId = existing[0].pageId;
            await db.execute(
                `UPDATE pages SET pagename = ?, displayorder = ?, icon = ?, categoryId = ?, isActive = 1, updated_at = NOW()
                 WHERE pageId = ?`,
                [pagename, displayorder, icon, categoryId, pageId]
            );
        } else {
            const [ins] = await db.execute(
                `INSERT INTO pages (pagename, displayorder, url, icon, isActive, categoryId, created_at, updated_at)
                 VALUES (?, ?, ?, ?, 1, ?, NOW(), NOW())`,
                [pagename, displayorder, url, icon, categoryId]
            );
            pageId = ins.insertId;
        }
        if (superRole?.id) {
            try {
                await syncSuperAdminPermissionForPage(superRole.id, pageId);
            } catch (permErr) {
                console.warn('seedAiConfigurationPages permission:', permErr.message);
            }
        }
    }
}

async function migrateAiIntegrationModule() {
    try {
        await db.execute(`
            CREATE TABLE IF NOT EXISTS ai_providers (
                id INT AUTO_INCREMENT PRIMARY KEY,
                code VARCHAR(64) NOT NULL UNIQUE,
                name VARCHAR(128) NOT NULL,
                base_url VARCHAR(512) NULL,
                default_model VARCHAR(128) NULL,
                capabilities JSON NULL,
                routing_strategy VARCHAR(32) NOT NULL DEFAULT 'shuffle',
                is_active TINYINT(1) NOT NULL DEFAULT 1,
                sort_order INT NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);

        await db.execute(`
            CREATE TABLE IF NOT EXISTS ai_credentials (
                id INT AUTO_INCREMENT PRIMARY KEY,
                provider_id INT NOT NULL,
                label VARCHAR(128) NOT NULL,
                api_key_encrypted TEXT NOT NULL,
                api_key_hint VARCHAR(32) NULL,
                org_id VARCHAR(128) NULL,
                model_override VARCHAR(128) NULL,
                weight INT NOT NULL DEFAULT 1,
                priority INT NOT NULL DEFAULT 0,
                daily_quota INT NULL,
                used_today INT NOT NULL DEFAULT 0,
                quota_reset_at DATE NULL,
                last_used_at DATETIME NULL,
                error_count INT NOT NULL DEFAULT 0,
                last_error_at DATETIME NULL,
                is_active TINYINT(1) NOT NULL DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_ai_cred_provider (provider_id),
                INDEX idx_ai_cred_active (is_active, last_used_at),
                CONSTRAINT fk_ai_cred_provider FOREIGN KEY (provider_id) REFERENCES ai_providers(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);

        await db.execute(`
            CREATE TABLE IF NOT EXISTS ai_credential_usage (
                id BIGINT AUTO_INCREMENT PRIMARY KEY,
                credential_id INT NOT NULL,
                feature_code VARCHAR(64) NOT NULL,
                customer_id INT NULL,
                status VARCHAR(16) NOT NULL,
                latency_ms INT NULL,
                tokens_in INT NULL,
                tokens_out INT NULL,
                message VARCHAR(512) NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_ai_usage_cred (credential_id),
                INDEX idx_ai_usage_created (created_at),
                CONSTRAINT fk_ai_usage_cred FOREIGN KEY (credential_id) REFERENCES ai_credentials(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);

        const providers = [
            ['openai', 'OpenAI (GPT)', 'https://api.openai.com/v1/chat/completions', 'gpt-4o-mini', 1],
            ['anthropic', 'Anthropic (Claude)', 'https://api.anthropic.com/v1/messages', 'claude-3-5-haiku-latest', 2],
            ['google_gemini', 'Google Gemini', 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', 'gemini-2.0-flash', 3],
            ['mistral', 'Mistral AI', 'https://api.mistral.ai/v1/chat/completions', 'mistral-small-latest', 4],
            ['groq', 'Groq', 'https://api.groq.com/openai/v1/chat/completions', 'llama-3.3-70b-versatile', 5]
        ];

        const caps = JSON.stringify(['design_generate', 'text_completion']);

        for (const [code, name, baseUrl, model, sortOrder] of providers) {
            await db.execute(
                `INSERT IGNORE INTO ai_providers (code, name, base_url, default_model, capabilities, routing_strategy, sort_order)
                 VALUES (?, ?, ?, ?, ?, 'shuffle', ?)`,
                [code, name, baseUrl, model, caps, sortOrder]
            );
        }

        await seedAiConfigurationPages();
    } catch (err) {
        console.warn('migrateAiIntegrationModule:', err.message);
    }
}

async function migrateDesignAiChatsModule() {
    try {
        await db.execute(`
            CREATE TABLE IF NOT EXISTS design_ai_chat_scopes (
                scope_key VARCHAR(120) NOT NULL,
                customer_id INT NOT NULL,
                design_id INT NULL,
                category_id INT NULL,
                active_chat_public_id VARCHAR(64) NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (scope_key),
                INDEX idx_dacs_customer (customer_id),
                INDEX idx_dacs_design (design_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);

        await db.execute(`
            CREATE TABLE IF NOT EXISTS design_ai_chats (
                id INT AUTO_INCREMENT PRIMARY KEY,
                public_id VARCHAR(64) NOT NULL,
                customer_id INT NOT NULL,
                scope_key VARCHAR(120) NOT NULL,
                design_id INT NULL,
                category_id INT NULL,
                title VARCHAR(80) NOT NULL DEFAULT 'New chat',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                UNIQUE KEY uk_dac_public_id (public_id),
                INDEX idx_dac_scope (customer_id, scope_key),
                INDEX idx_dac_updated (updated_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);

        await db.execute(`
            CREATE TABLE IF NOT EXISTS design_ai_chat_messages (
                id BIGINT AUTO_INCREMENT PRIMARY KEY,
                public_id VARCHAR(64) NOT NULL,
                chat_id INT NOT NULL,
                role ENUM('user', 'assistant') NOT NULL,
                kind ENUM('text', 'design') NOT NULL DEFAULT 'text',
                content TEXT NOT NULL,
                design_preview_json LONGTEXT NULL,
                is_loading TINYINT(1) NOT NULL DEFAULT 0,
                message_at DATETIME NOT NULL,
                sort_order INT NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE KEY uk_dacm_public_id (public_id),
                INDEX idx_dacm_chat_sort (chat_id, sort_order),
                CONSTRAINT fk_dacm_chat FOREIGN KEY (chat_id) REFERENCES design_ai_chats(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        `);

        console.log('design_ai_chats tables ensured');
    } catch (err) {
        console.warn('migrateDesignAiChatsModule:', err.message);
    }
}

async function migrateProductCategoriesStudioFields() {
    try {
        const [cols] = await db.execute(`SHOW COLUMNS FROM product_categories`);
        const names = (cols || []).map((c) => c.Field);
        if (!names.includes('media_type')) {
            await db.execute(
                `ALTER TABLE product_categories ADD COLUMN media_type ENUM('image','video','audio') NOT NULL DEFAULT 'image' AFTER name`
            );
        }
        const dimCols = [
            ['height_px', 'INT NOT NULL DEFAULT 0'],
            ['width_px', 'INT NOT NULL DEFAULT 0'],
            ['bleed_px', 'INT NOT NULL DEFAULT 12'],
            ['safe_margin_px', 'INT NOT NULL DEFAULT 20'],
            ['dpi_required', 'INT NOT NULL DEFAULT 300'],
            ['color_mode', "VARCHAR(8) NOT NULL DEFAULT 'CMYK'"],
            ['max_layers', 'INT NOT NULL DEFAULT 10'],
            ['min_pages', 'INT NOT NULL DEFAULT 1'],
            ['max_pages', 'INT NOT NULL DEFAULT 1']
        ];
        for (const [col, def] of dimCols) {
            if (!names.includes(col)) {
                await db.execute(`ALTER TABLE product_categories ADD COLUMN ${col} ${def}`);
            }
        }
        console.log('product_categories studio fields ensured');
    } catch (err) {
        console.warn('migrateProductCategoriesStudioFields:', err.message);
    }
}

async function migrateDesignStudioDesignsStudioMode() {
    try {
        const [cols] = await db.execute(`SHOW COLUMNS FROM design_studio_designs`);
        const names = (cols || []).map((c) => c.Field);
        if (!names.includes('studio_mode')) {
            await db.execute(
                `ALTER TABLE design_studio_designs ADD COLUMN studio_mode VARCHAR(16) NULL DEFAULT 'image' AFTER categoryId`
            );
        }
        if (!names.includes('pages_json')) {
            await db.execute(`ALTER TABLE design_studio_designs ADD COLUMN pages_json LONGTEXT NULL AFTER elementsJson`);
        }
        console.log('design_studio_designs studio_mode ensured');
    } catch (err) {
        console.warn('migrateDesignStudioDesignsStudioMode:', err.message);
    }
}

module.exports = initializeDatabase;