const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { logAudit } = require('../utils/audit');

const FREE_PLAN_MAX_USERS = 5;
const FREE_PLAN_MAX_PROJECTS = 3;

const SUBDOMAIN_REGEX = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

exports.registerTenant = async (req, res) => {
  const { tenantName, subdomain, adminEmail, adminPassword, adminFullName } = req.body;

  if (!tenantName || !subdomain || !adminEmail || !adminPassword || !adminFullName) {
    return res.status(400).json({ success: false, message: 'All fields are required' });
  }

  if (adminPassword.length < 8) {
    return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
  }

  const normalizedSubdomain = String(subdomain).trim().toLowerCase();
  if (normalizedSubdomain.length < 3 || normalizedSubdomain.length > 63 || !SUBDOMAIN_REGEX.test(normalizedSubdomain)) {
    return res.status(400).json({ success: false, message: 'Invalid subdomain format' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const tenantExists = await client.query('SELECT id FROM tenants WHERE subdomain = $1', [normalizedSubdomain]);
    if (tenantExists.rowCount > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, message: 'Subdomain already exists' });
    }

    const tenantInsert = await client.query(
      `INSERT INTO tenants (name, subdomain, status, subscription_plan, max_users, max_projects)
       VALUES ($1, $2, 'active', 'free', $3, $4)
       RETURNING id, subdomain`,
      [tenantName.trim(), normalizedSubdomain, FREE_PLAN_MAX_USERS, FREE_PLAN_MAX_PROJECTS]
    );

    const tenantId = tenantInsert.rows[0].id;
    const passwordHash = await bcrypt.hash(adminPassword, 10);

    const userInsert = await client.query(
      `INSERT INTO users (tenant_id, email, password_hash, full_name, role, is_active)
       VALUES ($1, $2, $3, $4, 'tenant_admin', true)
       RETURNING id, email, full_name, role`,
      [tenantId, adminEmail.trim().toLowerCase(), passwordHash, adminFullName.trim()]
    );

    await client.query('COMMIT');

    await logAudit({
      tenantId,
      userId: userInsert.rows[0].id,
      action: 'REGISTER_TENANT',
      entityType: 'tenant',
      entityId: tenantId,
      ipAddress: req.ip
    });

    return res.status(201).json({
      success: true,
      message: 'Tenant registered successfully',
      data: {
        tenantId,
        subdomain: tenantInsert.rows[0].subdomain,
        adminUser: {
          id: userInsert.rows[0].id,
          email: userInsert.rows[0].email,
          fullName: userInsert.rows[0].full_name,
          role: userInsert.rows[0].role
        }
      }
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({ success: false, message: 'Subdomain or email already exists' });
    }
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  } finally {
    client.release();
  }
};

exports.login = async (req, res) => {
  const { email, password, tenantSubdomain, tenantId } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required' });
  }

  try {
    let tenant = null;

    if (tenantSubdomain || tenantId) {
      const tenantResult = await pool.query(
        `SELECT id, status FROM tenants
         WHERE ${tenantSubdomain ? 'subdomain = $1' : 'id = $1'}`,
        [tenantSubdomain ? String(tenantSubdomain).toLowerCase() : tenantId]
      );

      if (tenantResult.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'Tenant not found' });
      }

      tenant = tenantResult.rows[0];
      if (tenant.status !== 'active') {
        return res.status(403).json({ success: false, message: 'Tenant is not active' });
      }
    }

    let userQuery =
      'SELECT id, tenant_id, email, password_hash, full_name, role, is_active FROM users WHERE email = $1';
    const values = [String(email).trim().toLowerCase()];

    if (tenant) {
      userQuery += ' AND tenant_id = $2';
      values.push(tenant.id);
    }

    const userResult = await pool.query(userQuery, values);
    if (userResult.rowCount === 0) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const user = userResult.rows[0];

    if (user.role !== 'super_admin' && !tenant) {
      return res.status(400).json({ success: false, message: 'tenantSubdomain or tenantId is required' });
    }

    if (!user.is_active) {
      return res.status(403).json({ success: false, message: 'Account inactive' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { userId: user.id, tenantId: user.tenant_id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    await logAudit({
      tenantId: user.tenant_id,
      userId: user.id,
      action: 'LOGIN',
      entityType: 'user',
      entityId: user.id,
      ipAddress: req.ip
    });

    return res.status(200).json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.full_name,
          role: user.role,
          tenantId: user.tenant_id
        },
        token,
        expiresIn: 86400
      }
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getCurrentUser = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         u.id,
         u.email,
         u.full_name,
         u.role,
         u.is_active,
         t.id AS tenant_id,
         t.name AS tenant_name,
         t.subdomain,
         t.subscription_plan,
         t.max_users,
         t.max_projects
       FROM users u
       LEFT JOIN tenants t ON t.id = u.tenant_id
       WHERE u.id = $1`,
      [req.user.userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const row = result.rows[0];
    return res.status(200).json({
      success: true,
      data: {
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        role: row.role,
        isActive: row.is_active,
        tenant: row.tenant_id
          ? {
              id: row.tenant_id,
              name: row.tenant_name,
              subdomain: row.subdomain,
              subscriptionPlan: row.subscription_plan,
              maxUsers: row.max_users,
              maxProjects: row.max_projects
            }
          : null
      }
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.logout = async (req, res) => {
  await logAudit({
    tenantId: req.user.tenantId,
    userId: req.user.userId,
    action: 'LOGOUT',
    entityType: 'user',
    entityId: req.user.userId,
    ipAddress: req.ip
  });

  return res.status(200).json({ success: true, message: 'Logged out successfully' });
};
