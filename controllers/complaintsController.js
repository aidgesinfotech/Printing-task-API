const db = require('../config/db');

// Get all complaints for the logged-in customer
const getCustomerComplaints = async (req, res) => {
    try {
        const customerId = req.userDetails?.id || req.userDetails?.data?.id;
        
        if (!customerId) {
            return res.status(401).json({
                status: 'error',
                message: 'Unauthorized - User ID not found'
            });
        }

        const [complaints] = await db.execute(
            `SELECT c.*, 
                (SELECT COUNT(*) FROM complaint_messages WHERE complaint_id = c.id) as message_count,
                (SELECT COUNT(*) FROM complaint_messages WHERE complaint_id = c.id AND sender_type = 'admin' AND is_read = 0) as unread_admin_messages
            FROM complaints c 
            WHERE c.customer_id = ? 
            ORDER BY c.created_at DESC`,
            [customerId]
        );

        res.status(200).json({
            status: 'success',
            data: complaints
        });
    } catch (error) {
        console.error('Error fetching customer complaints:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to fetch complaints'
        });
    }
};

// Create a new complaint
const createComplaint = async (req, res) => {
    try {
        const customerId = req.userDetails?.id || req.userDetails?.data?.id;
        const customerName = req.userDetails?.name || req.userDetails?.data?.name || 'Customer';
        const { title, description, category, priority } = req.body;
        
        if (!customerId) {
            return res.status(401).json({
                status: 'error',
                message: 'Unauthorized - User ID not found'
            });
        }

        if (!title || !description) {
            return res.status(400).json({
                status: 'error',
                message: 'Title and description are required'
            });
        }

        const [result] = await db.execute(
            `INSERT INTO complaints (customer_id, title, description, category, priority) 
             VALUES (?, ?, ?, ?, ?)`,
            [customerId, title, description, category || 'general', priority || 'medium']
        );

        const complaintId = result.insertId;

        // Fetch the created complaint
        const [complaints] = await db.execute(
            `SELECT * FROM complaints WHERE id = ?`,
            [complaintId]
        );

        res.status(201).json({
            status: 'success',
            message: 'Complaint created successfully',
            data: complaints[0]
        });
    } catch (error) {
        console.error('Error creating complaint:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to create complaint'
        });
    }
};

// Get complaint details with messages
const getComplaintDetails = async (req, res) => {
    try {
        const customerId = req.userDetails?.id || req.userDetails?.data?.id;
        const complaintId = req.params.id;
        
        if (!customerId) {
            return res.status(401).json({
                status: 'error',
                message: 'Unauthorized - User ID not found'
            });
        }

        // Get complaint details
        const [complaints] = await db.execute(
            `SELECT c.*, 
                cust.name as customer_name,
                cust.email as customer_email
            FROM complaints c 
            JOIN customers cust ON c.customer_id = cust.id
            WHERE c.id = ? AND c.customer_id = ?`,
            [complaintId, customerId]
        );

        if (complaints.length === 0) {
            return res.status(404).json({
                status: 'error',
                message: 'Complaint not found'
            });
        }

        // Get all messages for this complaint
        const [messages] = await db.execute(
            `SELECT * FROM complaint_messages 
             WHERE complaint_id = ? 
             ORDER BY created_at ASC`,
            [complaintId]
        );

        // Mark admin messages as read
        await db.execute(
            `UPDATE complaint_messages 
             SET is_read = 1 
             WHERE complaint_id = ? AND sender_type = 'admin' AND is_read = 0`,
            [complaintId]
        );

        res.status(200).json({
            status: 'success',
            data: {
                complaint: complaints[0],
                messages: messages
            }
        });
    } catch (error) {
        console.error('Error fetching complaint details:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to fetch complaint details'
        });
    }
};

// Add message to complaint (customer side)
const addMessage = async (req, res) => {
    try {
        const customerId = req.userDetails?.id || req.userDetails?.data?.id;
        const customerName = req.userDetails?.name || req.userDetails?.data?.name || 'Customer';
        const complaintId = req.params.id;
        const { message } = req.body;
        
        if (!customerId) {
            return res.status(401).json({
                status: 'error',
                message: 'Unauthorized - User ID not found'
            });
        }

        if (!message || message.trim() === '') {
            return res.status(400).json({
                status: 'error',
                message: 'Message is required'
            });
        }

        // Verify complaint belongs to customer
        const [complaints] = await db.execute(
            `SELECT * FROM complaints WHERE id = ? AND customer_id = ?`,
            [complaintId, customerId]
        );

        if (complaints.length === 0) {
            return res.status(404).json({
                status: 'error',
                message: 'Complaint not found'
            });
        }

        // Insert message
        const [result] = await db.execute(
            `INSERT INTO complaint_messages (complaint_id, sender_type, sender_id, sender_name, message) 
             VALUES (?, 'customer', ?, ?, ?)`,
            [complaintId, customerId, customerName, message]
        );

        // Update complaint updated_at
        await db.execute(
            `UPDATE complaints SET updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [complaintId]
        );

        const [messages] = await db.execute(
            `SELECT * FROM complaint_messages WHERE id = ?`,
            [result.insertId]
        );

        res.status(201).json({
            status: 'success',
            message: 'Message added successfully',
            data: messages[0]
        });
    } catch (error) {
        console.error('Error adding message:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to add message'
        });
    }
};

// ==================== ADMIN FUNCTIONS ====================

// Get all complaints (for admin)
const getAllComplaints = async (req, res) => {
    try {
        const { status, priority, search, page = 1, limit = 10 } = req.query;
        
        let whereClause = 'WHERE 1=1';
        const params = [];

        if (status) {
            whereClause += ' AND c.status = ?';
            params.push(status);
        }

        if (priority) {
            whereClause += ' AND c.priority = ?';
            params.push(priority);
        }

        if (search) {
            whereClause += ` AND (c.title LIKE ? OR c.description LIKE ? OR cust.name LIKE ? OR cust.email LIKE ?)`;
            const searchPattern = `%${search}%`;
            params.push(searchPattern, searchPattern, searchPattern, searchPattern);
        }

        // Get total count
        const [countResult] = await db.execute(
            `SELECT COUNT(*) as total FROM complaints c 
             JOIN customers cust ON c.customer_id = cust.id ${whereClause}`,
            params
        );
        const total = countResult[0].total;

        // Get complaints with pagination
        const offset = (page - 1) * limit;
        const [complaints] = await db.execute(
            `SELECT c.*, 
                cust.name as customer_name,
                cust.email as customer_email,
                cust.mobile as customer_mobile,
                (SELECT COUNT(*) FROM complaint_messages WHERE complaint_id = c.id) as message_count,
                (SELECT COUNT(*) FROM complaint_messages WHERE complaint_id = c.id AND sender_type = 'customer' AND is_read = 0) as unread_customer_messages,
                (SELECT message FROM complaint_messages WHERE complaint_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message
            FROM complaints c 
            JOIN customers cust ON c.customer_id = cust.id
            ${whereClause}
            ORDER BY c.updated_at DESC
            LIMIT ? OFFSET ?`,
            [...params, parseInt(limit), parseInt(offset)]
        );

        res.status(200).json({
            status: 'success',
            data: {
                complaints,
                pagination: {
                    total,
                    page: parseInt(page),
                    limit: parseInt(limit),
                    totalPages: Math.ceil(total / limit)
                }
            }
        });
    } catch (error) {
        console.error('Error fetching all complaints:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to fetch complaints'
        });
    }
};

// Get single complaint details with messages (for admin)
const getAdminComplaintDetails = async (req, res) => {
    try {
        const complaintId = req.params.id;

        // Get complaint details
        const [complaints] = await db.execute(
            `SELECT c.*, 
                cust.name as customer_name,
                cust.email as customer_email,
                cust.mobile as customer_mobile,
                cust.address as customer_address,
                cust.city as customer_city,
                cust.state as customer_state
            FROM complaints c 
            JOIN customers cust ON c.customer_id = cust.id
            WHERE c.id = ?`,
            [complaintId]
        );

        if (complaints.length === 0) {
            return res.status(404).json({
                status: 'error',
                message: 'Complaint not found'
            });
        }

        // Get all messages
        const [messages] = await db.execute(
            `SELECT * FROM complaint_messages 
             WHERE complaint_id = ? 
             ORDER BY created_at ASC`,
            [complaintId]
        );

        // Mark customer messages as read
        await db.execute(
            `UPDATE complaint_messages 
             SET is_read = 1 
             WHERE complaint_id = ? AND sender_type = 'customer' AND is_read = 0`,
            [complaintId]
        );

        res.status(200).json({
            status: 'success',
            data: {
                complaint: complaints[0],
                messages: messages
            }
        });
    } catch (error) {
        console.error('Error fetching admin complaint details:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to fetch complaint details'
        });
    }
};

// Add admin message to complaint
const addAdminMessage = async (req, res) => {
    try {
        const adminId = req.userDetails?.id || req.userDetails?.data?.id;
        const adminName = req.userDetails?.name || req.userDetails?.data?.name || 'Admin';
        const complaintId = req.params.id;
        const { message } = req.body;
        
        if (!adminId) {
            return res.status(401).json({
                status: 'error',
                message: 'Unauthorized - Admin ID not found'
            });
        }

        if (!message || message.trim() === '') {
            return res.status(400).json({
                status: 'error',
                message: 'Message is required'
            });
        }

        // Verify complaint exists
        const [complaints] = await db.execute(
            `SELECT * FROM complaints WHERE id = ?`,
            [complaintId]
        );

        if (complaints.length === 0) {
            return res.status(404).json({
                status: 'error',
                message: 'Complaint not found'
            });
        }

        // Insert message
        const [result] = await db.execute(
            `INSERT INTO complaint_messages (complaint_id, sender_type, sender_id, sender_name, message) 
             VALUES (?, 'admin', ?, ?, ?)`,
            [complaintId, adminId, adminName, message]
        );

        // Update complaint updated_at
        await db.execute(
            `UPDATE complaints SET updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [complaintId]
        );

        const [messages] = await db.execute(
            `SELECT * FROM complaint_messages WHERE id = ?`,
            [result.insertId]
        );

        res.status(201).json({
            status: 'success',
            message: 'Message added successfully',
            data: messages[0]
        });
    } catch (error) {
        console.error('Error adding admin message:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to add message'
        });
    }
};

// Update complaint status (admin only)
const updateComplaintStatus = async (req, res) => {
    try {
        const complaintId = req.params.id;
        const { status, priority, admin_notes } = req.body;

        const [complaints] = await db.execute(
            `SELECT * FROM complaints WHERE id = ?`,
            [complaintId]
        );

        if (complaints.length === 0) {
            return res.status(404).json({
                status: 'error',
                message: 'Complaint not found'
            });
        }

        let updateFields = [];
        let params = [];

        if (status) {
            updateFields.push('status = ?');
            params.push(status);
            
            // If status is resolved or closed, set resolved_at
            if (status === 'resolved' || status === 'closed') {
                updateFields.push('resolved_at = CURRENT_TIMESTAMP');
            }
        }

        if (priority) {
            updateFields.push('priority = ?');
            params.push(priority);
        }

        if (admin_notes !== undefined) {
            updateFields.push('admin_notes = ?');
            params.push(admin_notes);
        }

        if (updateFields.length === 0) {
            return res.status(400).json({
                status: 'error',
                message: 'No fields to update'
            });
        }

        params.push(complaintId);

        await db.execute(
            `UPDATE complaints SET ${updateFields.join(', ')} WHERE id = ?`,
            params
        );

        const [updatedComplaints] = await db.execute(
            `SELECT c.*, cust.name as customer_name, cust.email as customer_email
             FROM complaints c 
             JOIN customers cust ON c.customer_id = cust.id
             WHERE c.id = ?`,
            [complaintId]
        );

        res.status(200).json({
            status: 'success',
            message: 'Complaint updated successfully',
            data: updatedComplaints[0]
        });
    } catch (error) {
        console.error('Error updating complaint:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to update complaint'
        });
    }
};

// Get complaint statistics (for admin dashboard)
const getComplaintStats = async (req, res) => {
    try {
        const [statusStats] = await db.execute(
            `SELECT status, COUNT(*) as count FROM complaints GROUP BY status`
        );

        const [priorityStats] = await db.execute(
            `SELECT priority, COUNT(*) as count FROM complaints GROUP BY priority`
        );

        const [totalResult] = await db.execute(
            `SELECT COUNT(*) as total FROM complaints`
        );

        const [unreadResult] = await db.execute(
            `SELECT COUNT(*) as unread FROM complaint_messages WHERE sender_type = 'customer' AND is_read = 0`
        );

        res.status(200).json({
            status: 'success',
            data: {
                total: totalResult[0].total,
                unreadMessages: unreadResult[0].unread,
                byStatus: statusStats,
                byPriority: priorityStats
            }
        });
    } catch (error) {
        console.error('Error fetching complaint stats:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to fetch statistics'
        });
    }
};

module.exports = {
    getCustomerComplaints,
    createComplaint,
    getComplaintDetails,
    addMessage,
    getAllComplaints,
    getAdminComplaintDetails,
    addAdminMessage,
    updateComplaintStatus,
    getComplaintStats
};
