const pool = require('../config/db');

const logAudit = async ({ tenantId, userId, action, entityType, entityId, ipAddress }) => {
	try {
		await pool.query(
			`INSERT INTO audit_logs (tenant_id, user_id, action, entity_type, entity_id, ip_address)
			 VALUES ($1, $2, $3, $4, $5, $6)`,
			[tenantId || null, userId || null, action, entityType || null, entityId || null, ipAddress || null]
		);
	} catch (error) {
		console.error('Audit log failed:', error);
	}
};

module.exports = { logAudit };
