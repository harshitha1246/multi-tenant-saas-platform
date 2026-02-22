const pool = require('../config/db');
const bcrypt = require('bcrypt');
const { logAudit } = require('../utils/audit');

/* =========================
   API 8: Add User to Tenant
========================= */
exports.addUserToTenant = async (req, res) => {
  const { tenantId } = req.params;
  const { email, password, fullName, role } = req.body;
  const user = req.user;

  if (user.role !== 'tenant_admin' || String(user.tenantId) !== String(tenantId)) {
    return res.status(403).json({ success: false, message: 'Forbidden: tenant_admin only' });
  }

  if (!email || !password || !fullName) {
    return res.status(400).json({ success: false, message: 'Email, password and fullName are required' });
  }

  if (password.length < 8) {
    return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
  }

  if (role && !['user', 'tenant_admin'].includes(role)) {
    return res.status(400).json({ success: false, message: 'Invalid role' });
  }

  try {
    const tenantResult = await pool.query('SELECT max_users, status FROM tenants WHERE id=$1', [tenantId]);
    if (!tenantResult.rows[0]) return res.status(404).json({ success: false, message: 'Tenant not found' });

    if (tenantResult.rows[0].status !== 'active') {
      return res.status(403).json({ success: false, message: 'Tenant is not active' });
    }

    const maxUsers = tenantResult.rows[0].max_users;

    const userCountResult = await pool.query('SELECT COUNT(*) FROM users WHERE tenant_id=$1', [tenantId]);
    if (parseInt(userCountResult.rows[0].count, 10) >= maxUsers) {
      return res.status(403).json({ success: false, message: 'Subscription limit reached' });
    }

    const emailCheck = await pool.query('SELECT id FROM users WHERE email=$1 AND tenant_id=$2', [email, tenantId]);
    if (emailCheck.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'Email already exists in this tenant' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const insertUser = await pool.query(
      `INSERT INTO users (tenant_id, email, password_hash, full_name, role, is_active, created_at)
       VALUES ($1, $2, $3, $4, $5, true, CURRENT_TIMESTAMP)
       RETURNING id, email, full_name AS "fullName", role, tenant_id AS "tenantId", is_active AS "isActive", created_at AS "createdAt"`,
      [tenantId, email.toLowerCase(), hashedPassword, fullName, role || 'user']
    );

    res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: insertUser.rows[0]
    });

    await logAudit({
      tenantId,
      userId: user.userId,
      action: 'CREATE_USER',
      entityType: 'user',
      entityId: insertUser.rows[0].id,
      ipAddress: req.ip
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/* =========================
   API 9: List Tenant Users
========================= */
exports.listTenantUsers = async (req, res) => {
  const { tenantId } = req.params;
  const user = req.user;

  if (user.role !== 'super_admin' && String(user.tenantId) !== String(tenantId)) {
    return res.status(403).json({ success: false, message: 'Forbidden: Not your tenant' });
  }

  const { search = '', role, page = 1, limit = 50 } = req.query;
  const safeLimit = Math.min(parseInt(limit, 10) || 50, 100);
  const safePage = parseInt(page, 10) || 1;
  const offset = (safePage - 1) * safeLimit;

  try {
    let query = 'SELECT id, email, full_name AS "fullName", role, is_active AS "isActive", created_at AS "createdAt" FROM users WHERE tenant_id=$1';
    const params = [tenantId];
    let idx = 2;

    if (search) {
      query += ` AND (LOWER(full_name) LIKE $${idx} OR LOWER(email) LIKE $${idx})`;
      params.push(`%${search.toLowerCase()}%`);
      idx++;
    }

    if (role) {
      query += ` AND role=$${idx}`;
      params.push(role);
      idx++;
    }

    query += ` ORDER BY created_at DESC LIMIT $${idx} OFFSET $${idx + 1}`;
    params.push(safeLimit, offset);

    const usersResult = await pool.query(query, params);

    let countQuery = 'SELECT COUNT(*) FROM users WHERE tenant_id=$1';
    const countParams = [tenantId];
    let countIdx = 2;
    if (search) {
      countQuery += ` AND (LOWER(full_name) LIKE $${countIdx} OR LOWER(email) LIKE $${countIdx})`;
      countParams.push(`%${search.toLowerCase()}%`);
      countIdx++;
    }
    if (role) {
      countQuery += ` AND role=$${countIdx}`;
      countParams.push(role);
    }

    const countResult = await pool.query(countQuery, countParams);
    const total = parseInt(countResult.rows[0].count, 10);
    const totalPages = Math.ceil(total / safeLimit);

    res.json({
      success: true,
      data: {
        users: usersResult.rows,
        total,
        pagination: {
          currentPage: safePage,
          totalPages,
          limit: safeLimit
        }
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/* =========================
   API 10: Update User
========================= */
exports.updateUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const { fullName, role, isActive, password } = req.body;
    const requester = req.user;

    // Fetch user to update
    const userResult = await pool.query('SELECT * FROM users WHERE id=$1', [userId]);
    if (!userResult.rowCount) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const target = userResult.rows[0];

    const isSuperAdmin = requester.role === 'super_admin';
    const isTenantAdmin = requester.role === 'tenant_admin';
    const isSelf = requester.userId === userId;
    const sameTenant = String(target.tenant_id) === String(requester.tenantId);

    if (!isSuperAdmin && !sameTenant) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    if (!isSuperAdmin && !isTenantAdmin && !isSelf) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    if (role && !['user', 'tenant_admin', 'super_admin'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role' });
    }

    if ((role !== undefined || isActive !== undefined) && !(isSuperAdmin || isTenantAdmin)) {
      return res.status(403).json({ success: false, message: 'Cannot update role or isActive' });
    }

    if (role === 'super_admin' && !isSuperAdmin) {
      return res.status(403).json({ success: false, message: 'Cannot elevate to super_admin' });
    }

    if (password && password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
    }

    const fields = [];
    const values = [];
    let idx = 1;

    if (fullName) { fields.push(`full_name=$${idx++}`); values.push(fullName); }
    if (role !== undefined && (isSuperAdmin || isTenantAdmin)) { fields.push(`role=$${idx++}`); values.push(role); }
    if (isActive !== undefined && (isSuperAdmin || isTenantAdmin)) { fields.push(`is_active=$${idx++}`); values.push(isActive); }
    if (password) {
      const hashedPassword = await bcrypt.hash(password, 10);
      fields.push(`password_hash=$${idx++}`);
      values.push(hashedPassword);
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');

    if (fields.length === 1) {
      return res.status(400).json({ success: false, message: 'Nothing to update' });
    }

    values.push(userId);
    const query = `UPDATE users SET ${fields.join(', ')} WHERE id=$${idx} RETURNING id, full_name AS "fullName", role, updated_at AS "updatedAt"`;
    const updated = await pool.query(query, values);

    await logAudit({
      tenantId: target.tenant_id,
      userId: requester.userId,
      action: 'UPDATE_USER',
      entityType: 'user',
      entityId: userId,
      ipAddress: req.ip
    });

    return res.json({ success: true, message: 'User updated successfully', data: updated.rows[0] });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

/* =========================
   API 11: Delete User
========================= */
exports.deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const requester = req.user;

    if (requester.userId === userId) {
      return res.status(403).json({ success: false, message: 'Cannot delete yourself' });
    }

    const requesterIsAdmin = requester.role === 'tenant_admin' || requester.role === 'super_admin';
    if (!requesterIsAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const userResult = await pool.query('SELECT * FROM users WHERE id=$1', [userId]);
    if (!userResult.rowCount) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const target = userResult.rows[0];

    if (requester.role !== 'super_admin' && String(target.tenant_id) !== String(requester.tenantId)) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    await pool.query('UPDATE tasks SET assigned_to = NULL WHERE assigned_to = $1', [userId]);
    await pool.query('DELETE FROM users WHERE id=$1', [userId]);

    await logAudit({
      tenantId: target.tenant_id,
      userId: requester.userId,
      action: 'DELETE_USER',
      entityType: 'user',
      entityId: userId,
      ipAddress: req.ip
    });

    return res.json({ success: true, message: 'User deleted successfully' });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};
