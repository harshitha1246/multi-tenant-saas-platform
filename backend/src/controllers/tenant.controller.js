const pool = require('../config/db');
const { logAudit } = require('../utils/audit');

const PLAN_LIMITS = {
  free: { maxUsers: 5, maxProjects: 3 },
  pro: { maxUsers: 25, maxProjects: 15 },
  enterprise: { maxUsers: 100, maxProjects: 50 }
};

/**
 * API 5: Get Tenant Details
 */
exports.getTenantDetails = async (req, res) => {
  const { tenantId } = req.params;
  const user = req.user;

  try {
    const tenantResult = await pool.query('SELECT * FROM tenants WHERE id = $1', [tenantId]);

    if (tenantResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Tenant not found' });
    }

    if (user.role !== 'super_admin' && String(user.tenantId) !== String(tenantId)) {
      return res.status(403).json({ success: false, message: 'Unauthorized access' });
    }

    const tenant = tenantResult.rows[0];

    const statsResult = await pool.query(
      `SELECT 
         (SELECT COUNT(*) FROM users WHERE tenant_id = $1) AS totalUsers,
         (SELECT COUNT(*) FROM projects WHERE tenant_id = $1) AS totalProjects,
         (SELECT COUNT(*) FROM tasks WHERE tenant_id = $1) AS totalTasks`,
      [tenantId]
    );

    res.json({
      success: true,
      data: {
        id: tenant.id,
        name: tenant.name,
        subdomain: tenant.subdomain,
        status: tenant.status,
        subscriptionPlan: tenant.subscription_plan,
        maxUsers: tenant.max_users,
        maxProjects: tenant.max_projects,
        createdAt: tenant.created_at,
        updatedAt: tenant.updated_at,
        stats: {
          totalUsers: Number(statsResult.rows[0].totalusers) || 0,
          totalProjects: Number(statsResult.rows[0].totalprojects) || 0,
          totalTasks: Number(statsResult.rows[0].totaltasks) || 0
        }
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * API 6: Update Tenant
 */
exports.updateTenant = async (req, res) => {
  const { tenantId } = req.params;
  const user = req.user;
  const { name, status, subscriptionPlan, maxUsers, maxProjects } = req.body;

  try {
    const tenantResult = await pool.query('SELECT * FROM tenants WHERE id = $1', [tenantId]);

    if (tenantResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Tenant not found' });
    }

    const isSuperAdmin = user.role === 'super_admin';
    const isTenantAdminOfTenant = user.role === 'tenant_admin' && String(user.tenantId) === String(tenantId);

    if (!isSuperAdmin && !isTenantAdminOfTenant) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    if (!isSuperAdmin && (status !== undefined || subscriptionPlan || maxUsers !== undefined || maxProjects !== undefined)) {
      return res.status(403).json({ success: false, message: 'Only super_admin can update status/plan/limits' });
    }

    const updates = [];
    const values = [];
    let idx = 1;

    if (name) {
      updates.push(`name = $${idx}`);
      values.push(name.trim());
      idx++;
    }

    if (isSuperAdmin) {
      if (status !== undefined) {
        if (!['active', 'suspended', 'trial'].includes(status)) {
          return res.status(400).json({ success: false, message: 'Invalid status' });
        }
        updates.push(`status = $${idx}`);
        values.push(status);
        idx++;
      }

      if (subscriptionPlan) {
        if (!PLAN_LIMITS[subscriptionPlan]) {
          return res.status(400).json({ success: false, message: 'Invalid subscriptionPlan' });
        }
        updates.push(`subscription_plan = $${idx}`);
        values.push(subscriptionPlan);
        idx++;
      }

      if (maxUsers !== undefined) {
        updates.push(`max_users = $${idx}`);
        values.push(maxUsers);
        idx++;
      }
      if (maxProjects !== undefined) {
        updates.push(`max_projects = $${idx}`);
        values.push(maxProjects);
        idx++;
      }

      if (subscriptionPlan && maxUsers === undefined) {
        updates.push(`max_users = $${idx}`);
        values.push(PLAN_LIMITS[subscriptionPlan].maxUsers);
        idx++;
      }

      if (subscriptionPlan && maxProjects === undefined) {
        updates.push(`max_projects = $${idx}`);
        values.push(PLAN_LIMITS[subscriptionPlan].maxProjects);
        idx++;
      }
    }

    if (updates.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'No fields to update or unauthorized'
      });
    }

    // Always update updated_at
    updates.push('updated_at = CURRENT_TIMESTAMP');

    values.push(tenantId);

    const query = `
      UPDATE tenants
      SET ${updates.join(', ')}
      WHERE id = $${idx}
      RETURNING id, name, updated_at
    `;

    const updated = await pool.query(query, values);

    await logAudit({
      tenantId,
      userId: user.userId,
      action: 'UPDATE_TENANT',
      entityType: 'tenant',
      entityId: tenantId,
      ipAddress: req.ip
    });

    res.json({
      success: true,
      message: 'Tenant updated successfully',
      data: {
        id: updated.rows[0].id,
        name: updated.rows[0].name,
        updatedAt: updated.rows[0].updated_at
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * API 7: List All Tenants (Super Admin)
 */
exports.listAllTenants = async (req, res) => {
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ success: false, message: 'Not super_admin' });
  }

  const page = parseInt(req.query.page, 10) || 1;
  const limit = Math.min(parseInt(req.query.limit, 10) || 10, 100);
  const offset = (page - 1) * limit;
  const { status, subscriptionPlan } = req.query;

  try {
    const filters = [];
    const values = [];
    let idx = 1;

    if (status) {
      filters.push(`t.status = $${idx++}`);
      values.push(status);
    }
    if (subscriptionPlan) {
      filters.push(`t.subscription_plan = $${idx++}`);
      values.push(subscriptionPlan);
    }

    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const tenantsResult = await pool.query(
      `SELECT
         t.id,
         t.name,
         t.subdomain,
         t.status,
         t.subscription_plan,
         t.created_at,
         (SELECT COUNT(*)::int FROM users u WHERE u.tenant_id = t.id) AS total_users,
         (SELECT COUNT(*)::int FROM projects p WHERE p.tenant_id = t.id) AS total_projects
       FROM tenants t
       ${where}
       ORDER BY t.created_at DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...values, limit, offset]
    );

    const countResult = await pool.query(`SELECT COUNT(*)::int AS count FROM tenants t ${where}`, values);

    const totalTenants = Number(countResult.rows[0].count);
    const totalPages = Math.ceil(totalTenants / limit);

    const tenantsWithStats = tenantsResult.rows.map((t) => ({
      id: t.id,
      name: t.name,
      subdomain: t.subdomain,
      status: t.status,
      subscriptionPlan: t.subscription_plan,
      totalUsers: t.total_users,
      totalProjects: t.total_projects,
      createdAt: t.created_at
    }));

    res.json({
      success: true,
      data: {
        tenants: tenantsWithStats,
        pagination: {
          currentPage: page,
          totalPages,
          totalTenants,
          limit
        }
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};
