const db = require('../config/db');

const Users = {
    create: async (data) => {
        const sql = 'INSERT INTO users (name, password, mobile, email, roleId, isActive, brandId, userType, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())';
        try {
            const [results] = await db.execute(sql, [
                data.name        ?? null,
                data.password    ?? null,
                data.mobile      ?? null,
                data.email       ?? null,
                data.roleId      ?? null,
                data.isActive    ?? 1,
                data.brandId     ?? null,
                data.userType    ?? 'Admin'
            ]);

            return { status: 'success', data: results };
        } catch (err) {
            throw err;
        }
    },

    getAll: async () => {
        try {
            const [roleCols] = await db.execute('SHOW COLUMNS FROM roles');
            const roleFields = roleCols.map((c) => c.Field);
            const roleLabel = roleFields.includes('name')
              ? (roleFields.includes('roleName') ? 'COALESCE(roles.name, roles.roleName)' : 'roles.name')
              : 'roles.roleName';
            const [results] = await db.execute(
                `SELECT users.*, ${roleLabel} AS roleName
                 FROM users LEFT JOIN roles ON users.roleId = roles.id ORDER BY users.created_at DESC`
            );

            const modifiedResults = results.map(user => ({
                ...user,
                roleName: user.roleName
            }));

            let dataJSON = {
                status: 'success',
                data: modifiedResults
            };

            return dataJSON;
        } catch (err) {
            throw err;
        }
    },

    
        
    getAllByPage: async (limit, pageNo, searchtxt) => {
        try {
            const offset = (pageNo - 1) * limit;
            const [roleCols] = await db.execute('SHOW COLUMNS FROM roles');
            const roleFields = roleCols.map((c) => c.Field);
            const roleLabel = roleFields.includes('name')
              ? (roleFields.includes('roleName') ? 'COALESCE(roles.name, roles.roleName)' : 'roles.name')
              : 'roles.roleName';

            const roleIsSystemCol = roleFields.includes('isSystem')
                ? 'COALESCE(roles.isSystem, 0) AS roleIsSystem'
                : '0 AS roleIsSystem';

            let query = `
                SELECT users.*, ${roleLabel} AS roleName, ${roleIsSystemCol}
                FROM users
                LEFT JOIN roles ON users.roleId = roles.id
            `;
            let queryParams = [];
            let countQuery = 'SELECT COUNT(*) AS totalCount FROM users';
            let countParams = [];

            if (searchtxt) {
                const columns = ['users.name', 'users.mobile', 'users.email'];
                const searchConditions = columns.map((col) => `${col} LIKE ?`).join(' OR ');
                query += ` WHERE ${searchConditions}`;
                queryParams = columns.map(() => `%${searchtxt}%`);
                countQuery += ` WHERE ${searchConditions}`;
                countParams = [...queryParams];
            }

            query += ' ORDER BY users.created_at DESC LIMIT ? OFFSET ?';
            queryParams.push(limit, offset);

            const [results] = await db.execute(query, queryParams);
            const [totalCountResults] = await db.execute(countQuery, countParams);
            const totalCount = totalCountResults[0].totalCount;
            const superAdminUserCount = await Users.countSuperAdminUsers();

            const modifiedResults = results.map(user => ({
                ...user,
                roleName: user.roleName
            }));

            return {
                status: 'success',
                data: modifiedResults,
                totalCount: totalCount,
                superAdminUserCount
            };
        } catch (err) {
            throw err;
        }
    },    


    getUserStatus: async (id) => {
        const sql = 'SELECT * FROM users WHERE id = ?';
        try {
            const [results] = await db.execute(sql, [id]);

            let status =  results[0].isActive;

            return status;
        } catch (err) {
            throw err;
        }
    },

    update: async (id, data) => {
        const fields = [];
        const params = [];

        if (data.name !== undefined) {
            fields.push('name = ?');
            params.push(data.name);
        }
        if (data.email !== undefined) {
            fields.push('email = ?');
            params.push(data.email);
        }
        if (data.password !== undefined) {
            fields.push('password = ?');
            params.push(data.password);
        }
        if (data.roleId !== undefined) {
            fields.push('roleId = ?');
            params.push(data.roleId);
        }
        if (data.isActive !== undefined) {
            fields.push('isActive = ?');
            params.push(data.isActive);
        }
        if (data.mobile !== undefined) {
            fields.push('mobile = ?');
            params.push(data.mobile);
        }
        if (data.brandId !== undefined) {
            fields.push('brandId = ?');
            params.push(data.brandId);
        }
        if (data.userType !== undefined) {
            fields.push('userType = ?');
            params.push(data.userType);
        }

        if (fields.length === 0) {
            return { status: 'success', data: { affectedRows: 0 } };
        }

        let sql = `UPDATE users SET ${fields.join(', ')}, updated_at = NOW() WHERE id = ?`;
        params.push(id);

        try {
            const [updateResults] = await db.execute(sql, params);

            const sqlSelect = 'SELECT * FROM users WHERE id = ?';
            const [updatedUser] = await db.execute(sqlSelect, [id]);

            if (updatedUser.length === 0) {
                throw new Error('User not found');
            }

            let dataJSON = {
                status: 'success',
                data: updatedUser[0]
            }

            return dataJSON;
        } catch (err) {
            throw err;
        }
    },
    updateUserToken: async (id, data) => {
        const sqlUpdate = 'UPDATE users SET token = ?, updated_at = NOW() WHERE id = ?';
        try {
            db.execute(sqlUpdate, [data, id]);
        } catch (err) {
            throw err;
        }
    },

    updateUserStatus: async (id, isActive, userDetails) => {
        const sql = 'UPDATE users SET isActive = ?, updated_at = NOW() WHERE id = ?';
        try {
            const [results] = await db.execute(sql, [isActive, id]);


            let dataJSON = {
                status: 'success',
                data: results
            };

            return dataJSON;
        } catch (err) {
            throw err;
        }
    },

    countSuperAdminUsers: async () => {
        const { getSuperAdminRole } = require('../utils/superAdminRole');
        const role = await getSuperAdminRole();
        if (!role) return 0;
        const [rows] = await db.execute('SELECT COUNT(*) AS c FROM users WHERE roleId = ?', [role.id]);
        return rows[0]?.c ?? 0;
    },

    assertUserDeletable: async (id) => {
        const { isSuperAdminRoleId } = require('../utils/superAdminRole');
        const [rows] = await db.execute('SELECT id, roleId FROM users WHERE id = ? LIMIT 1', [id]);
        if (!rows.length) {
            const err = new Error('User not found');
            err.statusCode = 404;
            throw err;
        }
        if (!(await isSuperAdminRoleId(rows[0].roleId))) return;
        const count = await Users.countSuperAdminUsers();
        if (count <= 1) {
            const err = new Error('Cannot delete the only SUPER ADMIN user');
            err.statusCode = 403;
            throw err;
        }
    },

    delete: async (id, userDetails) => {
        try {
            await Users.assertUserDeletable(id);
            const [results] = await db.execute('DELETE FROM users WHERE id = ?', [id]);
            return results;
        } catch (err) {
            throw err;
        }
    },

    findByEmail: async (email) => {
        const sql = 'SELECT * FROM users WHERE email = ?';
        try {
            const [results] = await db.execute(sql, [email]);

            return {
                status: 'success',
                data: results[0]
            };
        } catch (err) {
            throw err;
        }
    },

    getPagesByPermissionIds: async (permissions, user) => {
        // If no permissions, no pages
        if (!permissions || permissions.length === 0) return [];

        const pageIds = permissions
            .filter((permission) => {
                if (permission.action != null && permission.action !== undefined) {
                    return (Number(permission.action) & 1) === 1;
                }
                return permission.canView === 1 || permission.canView === true;
            })
            .map((permission) => permission.pageid ?? permission.pageId)
            .filter((id) => id !== undefined && id !== null);

        if (pageIds.length === 0) return [];

        const placeholders = pageIds.map(() => '?').join(', ');
        const sql = `SELECT * FROM pages WHERE pageId IN (${placeholders}) AND (isActive IS NULL OR isActive = 1)`;

        try {
            const [results] = await db.execute(sql, pageIds);

            // Attach the `action` bitmask from permissions (if present)
            results.forEach(page => {
                const permission = permissions.find(
                    p => (p.pageid ?? p.pageId) == page.pageId
                );
                if (permission) {
                    if (permission.action !== undefined && permission.action !== null) {
                        page.action = permission.action;
                    } else {
                        let action = 0;
                        if (permission.canView) action |= 1;
                        if (permission.canAdd) action |= 2;
                        if (permission.canEdit) action |= 4;
                        if (permission.canDelete) action |= 8;
                        page.action = action;
                    }
                }
            });

            return results;
        } catch (err) {
            throw err;
        }
    },

    getPermissionsByRoleId: async (roleId) => {
        const sql = 'SELECT * FROM permissions WHERE roleId = ?';
        try {
            const [results] = await db.execute(sql, [roleId]);
            return results;
        } catch (err) {
            throw err;
        }
    },

    verifyPassword: async function (inputPassword, storedPassword) {
        try {
            return inputPassword === storedPassword;
        } catch (err) {
            throw err;
        }
    },
};

module.exports = Users;