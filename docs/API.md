# API Documentation

Base URL: `/api`

Response format:

```json
{
  "success": true,
  "message": "optional",
  "data": {}
}
```

## Auth

1. `POST /auth/register-tenant` (Public)
- Body: `tenantName, subdomain, adminEmail, adminPassword, adminFullName`
- Success: `201` tenant + admin created in one transaction

2. `POST /auth/login` (Public)
- Body: `email, password, tenantSubdomain` (or `tenantId`)
- Success: `200` returns `user`, `token`, `expiresIn`

3. `GET /auth/me` (JWT)
- Header: `Authorization: Bearer <token>`
- Success: `200` returns current user and tenant info

4. `POST /auth/logout` (JWT)
- Success: `200`

## Tenant Management

5. `GET /tenants/:tenantId` (JWT)
- Access: same tenant member or `super_admin`
- Success: `200` tenant details + stats

6. `PUT /tenants/:tenantId` (JWT)
- Access: `tenant_admin` (name only) or `super_admin` (all fields)
- Success: `200`

7. `GET /tenants` (JWT)
- Access: `super_admin`
- Query: `page, limit, status, subscriptionPlan`
- Success: `200` paginated tenants with stats

## User Management

8. `POST /tenants/:tenantId/users` (JWT)
- Access: `tenant_admin` of same tenant
- Body: `email, password, fullName, role`
- Enforces `max_users`

9. `GET /tenants/:tenantId/users` (JWT)
- Access: same tenant member or `super_admin`
- Query: `search, role, page, limit`

10. `PUT /users/:userId` (JWT)
- Access: self (limited) or tenant/super admin
- Body: `fullName, role, isActive, password`

11. `DELETE /users/:userId` (JWT)
- Access: tenant/super admin
- Rule: cannot delete self

## Project Management

12. `POST /projects` (JWT)
- Body: `name, description, status`
- Enforces `max_projects`

13. `GET /projects` (JWT)
- Query: `status, search, page, limit`

14. `PUT /projects/:projectId` (JWT)
- Access: project creator, tenant admin, or super admin

15. `DELETE /projects/:projectId` (JWT)
- Access: project creator, tenant admin, or super admin

## Task Management

16. `POST /projects/:projectId/tasks` (JWT)
- Body: `title, description, assignedTo, priority, dueDate`

17. `GET /projects/:projectId/tasks` (JWT)
- Query: `status, assignedTo, priority, search, page, limit`

18. `PATCH /tasks/:taskId/status` (JWT)
- Body: `status`

19. `PUT /tasks/:taskId` (JWT)
- Body: `title, description, status, priority, assignedTo, dueDate`

Additional UI helper endpoint:
- `GET /tasks` (JWT): tenant task listing for dashboard cards
- `DELETE /tasks/:taskId` (JWT): task delete from project details

## Health Check

`GET /api/health`

```json
{
  "status": "ok",
  "database": "connected"
}
```
