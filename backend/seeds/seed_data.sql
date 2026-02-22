INSERT INTO users (id, tenant_id, email, password_hash, full_name, role, is_active)
SELECT gen_random_uuid(), NULL, 'superadmin@system.com', crypt('Admin@123', gen_salt('bf')), 'System Super Admin', 'super_admin', true
WHERE NOT EXISTS (
    SELECT 1 FROM users WHERE email = 'superadmin@system.com' AND role = 'super_admin'
);

INSERT INTO tenants (id, name, subdomain, status, subscription_plan, max_users, max_projects)
SELECT gen_random_uuid(), 'Demo Company', 'demo', 'active', 'pro', 25, 15
WHERE NOT EXISTS (
    SELECT 1 FROM tenants WHERE subdomain = 'demo'
);

INSERT INTO users (id, tenant_id, email, password_hash, full_name, role, is_active)
SELECT gen_random_uuid(), t.id, 'admin@demo.com', crypt('Demo@123', gen_salt('bf')), 'Demo Tenant Admin', 'tenant_admin', true
FROM tenants t
WHERE t.subdomain = 'demo'
AND NOT EXISTS (
    SELECT 1 FROM users u WHERE u.tenant_id = t.id AND u.email = 'admin@demo.com'
);

INSERT INTO users (id, tenant_id, email, password_hash, full_name, role, is_active)
SELECT gen_random_uuid(), t.id, 'user1@demo.com', crypt('User@123', gen_salt('bf')), 'Demo User One', 'user', true
FROM tenants t
WHERE t.subdomain = 'demo'
AND NOT EXISTS (
    SELECT 1 FROM users u WHERE u.tenant_id = t.id AND u.email = 'user1@demo.com'
);

INSERT INTO users (id, tenant_id, email, password_hash, full_name, role, is_active)
SELECT gen_random_uuid(), t.id, 'user2@demo.com', crypt('User@123', gen_salt('bf')), 'Demo User Two', 'user', true
FROM tenants t
WHERE t.subdomain = 'demo'
AND NOT EXISTS (
    SELECT 1 FROM users u WHERE u.tenant_id = t.id AND u.email = 'user2@demo.com'
);

INSERT INTO projects (id, tenant_id, name, description, status, created_by)
SELECT gen_random_uuid(), t.id, 'Project Alpha', 'First demo project', 'active', u.id
FROM tenants t
JOIN users u ON u.tenant_id = t.id AND u.email = 'admin@demo.com'
WHERE t.subdomain = 'demo'
AND NOT EXISTS (
    SELECT 1 FROM projects p WHERE p.tenant_id = t.id AND p.name = 'Project Alpha'
);

INSERT INTO projects (id, tenant_id, name, description, status, created_by)
SELECT gen_random_uuid(), t.id, 'Project Beta', 'Second demo project', 'active', u.id
FROM tenants t
JOIN users u ON u.tenant_id = t.id AND u.email = 'admin@demo.com'
WHERE t.subdomain = 'demo'
AND NOT EXISTS (
    SELECT 1 FROM projects p WHERE p.tenant_id = t.id AND p.name = 'Project Beta'
);

INSERT INTO tasks (id, project_id, tenant_id, title, description, status, priority, assigned_to, due_date)
SELECT gen_random_uuid(), p.id, p.tenant_id, 'Define scope', 'Define project scope and milestones', 'todo', 'high', u.id, CURRENT_DATE + INTERVAL '7 day'
FROM projects p
JOIN users u ON u.tenant_id = p.tenant_id AND u.email = 'user1@demo.com'
WHERE p.name = 'Project Alpha'
AND NOT EXISTS (SELECT 1 FROM tasks t WHERE t.project_id = p.id AND t.title = 'Define scope');

INSERT INTO tasks (id, project_id, tenant_id, title, description, status, priority, assigned_to, due_date)
SELECT gen_random_uuid(), p.id, p.tenant_id, 'Design wireframes', 'Create UI wireframes', 'in_progress', 'medium', u.id, CURRENT_DATE + INTERVAL '10 day'
FROM projects p
JOIN users u ON u.tenant_id = p.tenant_id AND u.email = 'user2@demo.com'
WHERE p.name = 'Project Alpha'
AND NOT EXISTS (SELECT 1 FROM tasks t WHERE t.project_id = p.id AND t.title = 'Design wireframes');

INSERT INTO tasks (id, project_id, tenant_id, title, description, status, priority, assigned_to, due_date)
SELECT gen_random_uuid(), p.id, p.tenant_id, 'Set up backend', 'Initialize backend modules', 'completed', 'high', u.id, CURRENT_DATE + INTERVAL '5 day'
FROM projects p
JOIN users u ON u.tenant_id = p.tenant_id AND u.email = 'user1@demo.com'
WHERE p.name = 'Project Alpha'
AND NOT EXISTS (SELECT 1 FROM tasks t WHERE t.project_id = p.id AND t.title = 'Set up backend');

INSERT INTO tasks (id, project_id, tenant_id, title, description, status, priority, assigned_to, due_date)
SELECT gen_random_uuid(), p.id, p.tenant_id, 'Create landing page', 'Build first marketing page', 'todo', 'medium', u.id, CURRENT_DATE + INTERVAL '8 day'
FROM projects p
JOIN users u ON u.tenant_id = p.tenant_id AND u.email = 'user2@demo.com'
WHERE p.name = 'Project Beta'
AND NOT EXISTS (SELECT 1 FROM tasks t WHERE t.project_id = p.id AND t.title = 'Create landing page');

INSERT INTO tasks (id, project_id, tenant_id, title, description, status, priority, assigned_to, due_date)
SELECT gen_random_uuid(), p.id, p.tenant_id, 'QA testing', 'Run smoke and regression tests', 'todo', 'low', u.id, CURRENT_DATE + INTERVAL '14 day'
FROM projects p
JOIN users u ON u.tenant_id = p.tenant_id AND u.email = 'user1@demo.com'
WHERE p.name = 'Project Beta'
AND NOT EXISTS (SELECT 1 FROM tasks t WHERE t.project_id = p.id AND t.title = 'QA testing');
