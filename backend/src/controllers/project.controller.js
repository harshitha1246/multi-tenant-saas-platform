const pool = require('../config/db');
const { logAudit } = require('../utils/audit');

/* =========================
   API 12: Create Project
========================= */
exports.createProject = async (req, res) => {
  const { name, description, status = 'active' } = req.body;
  const { tenantId, userId } = req.user;

  if (!name) {
    return res.status(400).json({ success: false, message: 'Project name required' });
  }

  if (!tenantId) {
    return res.status(403).json({ success: false, message: 'Super admin must act within a tenant context' });
  }

  if (!['active', 'archived', 'completed'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status' });
  }

  try {
    const tenantResult = await pool.query(
      'SELECT max_projects, status FROM tenants WHERE id = $1',
      [tenantId]
    );

    if (tenantResult.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Tenant not found' });
    }

    if (tenantResult.rows[0].status !== 'active') {
      return res.status(403).json({ success: false, message: 'Tenant is not active' });
    }

    const maxProjects = tenantResult.rows[0].max_projects;

    const countResult = await pool.query(
      'SELECT COUNT(*) FROM projects WHERE tenant_id = $1',
      [tenantId]
    );

    if (parseInt(countResult.rows[0].count, 10) >= maxProjects) {
      return res.status(403).json({
        success: false,
        message: 'Project limit reached'
      });
    }

    const result = await pool.query(
      `INSERT INTO projects (tenant_id, name, description, status, created_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, tenant_id, name, description, status, created_by, created_at`,
      [tenantId, name, description, status, userId]
    );

    await logAudit({
      tenantId,
      userId,
      action: 'CREATE_PROJECT',
      entityType: 'project',
      entityId: result.rows[0].id,
      ipAddress: req.ip
    });

    res.status(201).json({
      success: true,
      data: {
        id: result.rows[0].id,
        tenantId: result.rows[0].tenant_id,
        name: result.rows[0].name,
        description: result.rows[0].description,
        status: result.rows[0].status,
        createdBy: result.rows[0].created_by,
        createdAt: result.rows[0].created_at
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to create project' });
  }
};

// API 13: List Projects
exports.listProjects = async (req, res) => {
  const { tenantId, role } = req.user;
  const { status, search = '', page = 1, limit = 20 } = req.query;
  const safeLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const safePage = parseInt(page, 10) || 1;
  const offset = (safePage - 1) * safeLimit;

  try {
    const filters = [];
    const values = [];
    let idx = 1;

    if (role !== 'super_admin') {
      filters.push(`p.tenant_id = $${idx++}`);
      values.push(tenantId);
    } else if (req.query.tenantId) {
      filters.push(`p.tenant_id = $${idx++}`);
      values.push(req.query.tenantId);
    }

    if (status) {
      filters.push(`p.status = $${idx++}`);
      values.push(status);
    }

    if (search) {
      filters.push(`LOWER(p.name) LIKE $${idx++}`);
      values.push(`%${String(search).toLowerCase()}%`);
    }

    const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    let query = `
      SELECT 
        p.id,
        p.tenant_id,
        p.name,
        p.description,
        p.status,
        p.created_at,
        u.id AS creator_id,
        u.full_name AS creator_name,
        COUNT(t.id)::int AS task_count,
        COUNT(CASE WHEN t.status = 'completed' THEN 1 END)::int AS completed_task_count
      FROM projects p
      JOIN users u ON p.created_by = u.id
      LEFT JOIN tasks t ON t.project_id = p.id
      ${whereClause}
      GROUP BY p.id, u.id
      ORDER BY p.created_at DESC
      LIMIT $${idx++} OFFSET $${idx++}
    `;

    const result = await pool.query(query, [...values, safeLimit, offset]);

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS count FROM projects p ${whereClause}`,
      values
    );
    const total = countResult.rows[0].count;
    const totalPages = Math.ceil(total / safeLimit);

    const projects = result.rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      status: row.status,
      createdBy: {
        id: row.creator_id,
        fullName: row.creator_name
      },
      creatorName: row.creator_name,
      taskCount: row.task_count,
      completedTaskCount: row.completed_task_count,
      createdAt: row.created_at
    }));

    res.json({
      success: true,
      data: {
        projects,
        total,
        pagination: {
          currentPage: safePage,
          totalPages,
          limit: safeLimit
        }
      }
    });
  } catch (error) {
    console.error("List projects error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch projects"
    });
  }
};

exports.getProjectById = async (req, res) => {
  const { projectId } = req.params;
  const { tenantId, role } = req.user;

  try {
    const result = await pool.query(
      `SELECT p.id, p.tenant_id, p.name, p.description, p.status, p.created_by, p.created_at, p.updated_at,
              u.full_name AS creator_name
       FROM projects p
       JOIN users u ON p.created_by = u.id
       WHERE p.id = $1`,
      [projectId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const project = result.rows[0];
    if (role !== 'super_admin' && String(project.tenant_id) !== String(tenantId)) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    return res.status(200).json({
      success: true,
      data: {
        id: project.id,
        tenantId: project.tenant_id,
        name: project.name,
        description: project.description,
        status: project.status,
        createdBy: project.created_by,
        creatorName: project.creator_name,
        createdAt: project.created_at,
        updatedAt: project.updated_at
      }
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: 'Failed to fetch project' });
  }
};

/* =========================
   API 14: Update Project
========================= */
exports.updateProject = async (req, res) => {
  const { projectId } = req.params;
  const { name, description, status } = req.body;
  const { tenantId, role, userId } = req.user;

  try {
    const existing = await pool.query('SELECT * FROM projects WHERE id = $1', [projectId]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const project = existing.rows[0];
    if (role !== 'super_admin' && String(project.tenant_id) !== String(tenantId)) {
      return res.status(404).json({ success: false, message: 'Project not found OR belongs to different tenant' });
    }

    if (role !== 'super_admin' && role !== 'tenant_admin' && String(project.created_by) !== String(userId)) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const fields = [];
    const values = [];
    let idx = 1;

    if (name !== undefined) {
      fields.push(`name = $${idx++}`);
      values.push(name);
    }
    if (description !== undefined) {
      fields.push(`description = $${idx++}`);
      values.push(description);
    }
    if (status !== undefined) {
      if (!['active', 'archived', 'completed'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid status' });
      }
      fields.push(`status = $${idx++}`);
      values.push(status);
    }

    if (fields.length === 0) {
      return res.status(400).json({ success: false, message: 'Nothing to update' });
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(projectId);

    const result = await pool.query(
      `UPDATE projects
       SET ${fields.join(', ')}
       WHERE id = $${idx}
       RETURNING id, name, description, status, updated_at`,
      values
    );

    await logAudit({
      tenantId: project.tenant_id,
      userId,
      action: 'UPDATE_PROJECT',
      entityType: 'project',
      entityId: projectId,
      ipAddress: req.ip
    });

    res.json({
      success: true,
      message: 'Project updated successfully',
      data: {
        id: result.rows[0].id,
        name: result.rows[0].name,
        description: result.rows[0].description,
        status: result.rows[0].status,
        updatedAt: result.rows[0].updated_at
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to update project' });
  }
};

/* =========================
   API 15: Delete Project
========================= */
exports.deleteProject = async (req, res) => {
  const { projectId } = req.params;
  const { tenantId, role, userId } = req.user;

  try {
    const existing = await pool.query('SELECT * FROM projects WHERE id = $1', [projectId]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Project not found OR belongs to different tenant' });
    }

    const project = existing.rows[0];
    if (role !== 'super_admin' && String(project.tenant_id) !== String(tenantId)) {
      return res.status(404).json({ success: false, message: 'Project not found OR belongs to different tenant' });
    }

    if (role !== 'super_admin' && role !== 'tenant_admin' && String(project.created_by) !== String(userId)) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const result = await pool.query('DELETE FROM projects WHERE id = $1 RETURNING id', [projectId]);

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    await logAudit({
      tenantId: project.tenant_id,
      userId,
      action: 'DELETE_PROJECT',
      entityType: 'project',
      entityId: projectId,
      ipAddress: req.ip
    });

    res.json({ success: true, message: 'Project deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to delete project' });
  }
};
