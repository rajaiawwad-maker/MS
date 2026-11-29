# DJ & RAK Inventory Rental — API v1 User Manual

REST API v1 for the DJ & RAK Inventory Rental System.
Content type: `application/json`. 72 endpoints across 14 modules.

---

## 1. Base URL

| Environment | Base URL |
|---|---|
| Live (production) | `https://awwadevents.com/api/v1` |
| Local (XAMPP) | `http://localhost/project/MS/api/v1` |
| Phone on LAN | `http://<YOUR-PC-IP>/project/MS/api/v1` (e.g. `http://192.168.1.100/project/MS/api/v1`) |

Every endpoint below is shown relative to this base. In the tables, `{BASE}` stands for the base URL above.

**Full URL = `{BASE}` + the URL path.** For example, login is
`POST https://awwadevents.com/api/v1/auth/login` (live) or
`POST http://localhost/project/MS/api/v1/auth/login` (local).

---

## 2. Authentication

1. Call **`POST {BASE}/auth/login`** with JSON `{ "username": "...", "password": "..." }`.
2. The response returns a token in `data.access_token`.
3. Send that token on **every other request** as a header:
   `Authorization: Bearer <access_token>`
4. Call **`POST {BASE}/auth/logout`** to end the session.

Example (curl):

```bash
# 1) Login and capture the token
curl -X POST https://awwadevents.com/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"admin\",\"password\":\"admin123\"}"
# -> { "success": true, "data": { "access_token": "...." } }

# 2) Use the token
curl https://awwadevents.com/api/v1/auth/me \
  -H "Authorization: Bearer <access_token>"
```

> **Permissions:** most endpoints require a permission assigned to your role. Users with the
> `Administrator` role bypass all permission checks.

---

## 3. Response format

Success:

```json
{ "success": true, "message": "OK", "data": { }, "pagination": null }
```

Error:

```json
{ "success": false, "message": "Validation failed", "error_code": "validation_error",
  "errors": { "field_name": ["Message 1"] } }
```

| HTTP code | Meaning |
|---|---|
| 200 | OK |
| 400 | Validation / bad request |
| 401 | Missing or invalid token |
| 403 | Authenticated but no permission |
| 404 | Not found |
| 422 | Validation error (see `errors`) |

---

## 4. Pagination & filtering

List endpoints accept query parameters:

| Param | Default | Notes |
|---|---|---|
| `page` | 1 | Page number |
| `per_page` | 20 | Items per page, **max 100** |
| `q` | — | Free-text search (varies per endpoint) |

The response includes:

```json
"pagination": { "page": 1, "per_page": 20, "total": 134, "total_pages": 7 }
```

**Dates:** send dates as `DD/MM/YYYY`. Reports default to the current month when no range is given.

---

## 5. Endpoint reference

### 5.1 Auth

| Action | Method | URL | Permission | Body / Notes |
|---|---|---|---|---|
| Login | POST | `{BASE}/auth/login` | Public | `{ "username", "password" }` → returns `access_token` |
| Logout | POST | `{BASE}/auth/logout` | — | Invalidates current token |
| Current user | GET | `{BASE}/auth/me` | — | Profile + role + permissions |

### 5.2 Dashboard

| Action | Method | URL | Permission |
|---|---|---|---|
| Stats | GET | `{BASE}/dashboard/stats` | `view_dashboard` |
| Recent activity | GET | `{BASE}/dashboard/recent_activity` | `view_dashboard` |

### 5.3 Bookings

| Action | Method | URL | Permission | Body / Notes |
|---|---|---|---|---|
| List | GET | `{BASE}/bookings` | `view_bookings` | Filters: `status`, `client_id`, `date_from`, `date_to`, `q` |
| Detail | GET | `{BASE}/bookings/{id}` | `view_bookings` | |
| Create | POST | `{BASE}/bookings` | `create_bookings` | `{ "client_id", "date_from", "date_to", "quoted_amount" }` |
| Update | PUT | `{BASE}/bookings/{id}` | `edit_bookings` | Same fields as Create |
| Cancel | POST | `{BASE}/bookings/{id}/cancel` | `cancel_bookings` | |
| Set status | POST | `{BASE}/bookings/{id}/status` | `edit_bookings` | `{ "status" }` |
| Regenerate token | POST | `{BASE}/bookings/{id}/regenerate_token` | `edit_bookings` | Regenerates confirmation link |
| Invoice | GET | `{BASE}/bookings/{id}/invoice` | `view_bookings` | Invoice payload |

### 5.4 Calendar

| Action | Method | URL | Permission |
|---|---|---|---|
| List | GET | `{BASE}/calendar` | `view_calendar` |
| Download | GET | `{BASE}/calendar/download/{id}` | `view_calendar` |

### 5.5 Clients

| Action | Method | URL | Permission | Body / Notes |
|---|---|---|---|---|
| List | GET | `{BASE}/clients` | `view_clients` | Supports `q`, paging |
| Detail | GET | `{BASE}/clients/{id}` | `view_clients` | |
| Create | POST | `{BASE}/clients` | `manage_clients` | `{ "name", "phone", ... }` |
| Update | PUT | `{BASE}/clients/{id}` | `manage_clients` | `{ "name", "phone", ... }` |
| Delete | DELETE | `{BASE}/clients/{id}` | `manage_clients` | |
| Statement | GET | `{BASE}/clients/{id}/statement` | `view_financials` | Account statement |

### 5.6 Inventory

| Action | Method | URL | Permission | Body / Notes |
|---|---|---|---|---|
| Categories list | GET | `{BASE}/categories` | — | |
| Category create | POST | `{BASE}/categories` | `manage_setup` | `{ "name" }` |
| Category update | PUT | `{BASE}/categories/{id}` | `manage_setup` | `{ "name" }` |
| Category delete | DELETE | `{BASE}/categories/{id}` | `manage_setup` | |
| Item types list | GET | `{BASE}/item-types` | — | |
| Item type create | POST | `{BASE}/item-types` | `manage_setup` | `{ "name", "category_id", "quantity" }` |
| Item type update | PUT | `{BASE}/item-types/{id}` | `manage_setup` | same as create |
| Item type delete | DELETE | `{BASE}/item-types/{id}` | `manage_setup` | |
| Item type availability | GET | `{BASE}/item-types/{id}/availability` | — | Availability for one type |
| Availability (bulk) | GET | `{BASE}/availability/item-types` | — | Availability for all types |
| Inventory items list | GET | `{BASE}/inventory-items` | `manage_inventory` | |
| Inventory item create | POST | `{BASE}/inventory-items` | `manage_inventory` | `{ "item_type_id", "serial_number" }` |
| Inventory item update | PUT | `{BASE}/inventory-items/{id}` | `manage_inventory` | same as create |
| Inventory item delete | DELETE | `{BASE}/inventory-items/{id}` | `manage_inventory` | |

### 5.7 Expenses

| Action | Method | URL | Permission | Body / Notes |
|---|---|---|---|---|
| Expense types list | GET | `{BASE}/expense-types` | — | |
| Expense type create | POST | `{BASE}/expense-types` | `manage_setup` | `{ "name" }` |
| Expense type update | PUT | `{BASE}/expense-types/{id}` | `manage_setup` | `{ "name" }` |
| Expense type delete | DELETE | `{BASE}/expense-types/{id}` | `manage_setup` | |
| Expenses list | GET | `{BASE}/expenses` | `view_expenses` | |
| Expense create | POST | `{BASE}/expenses` | `manage_expenses` | `{ "type_id", "date", "amount" }` |
| Expense update | PUT | `{BASE}/expenses/{id}` | `manage_expenses` | same as create |
| Expense delete | DELETE | `{BASE}/expenses/{id}` | `manage_expenses` | |

### 5.8 Payments

| Action | Method | URL | Permission | Body / Notes |
|---|---|---|---|---|
| List | GET | `{BASE}/payments` | `view_bookings` | |
| Create | POST | `{BASE}/payments` | `record_payments` | `{ "booking_id", "payment_date", "amount" }` |
| Delete | DELETE | `{BASE}/payments/{id}` | `record_payments` | |

### 5.9 Reports

| Action | Method | URL | Permission | Notes |
|---|---|---|---|---|
| Bookings report | GET | `{BASE}/reports/bookings` | `view_reports` | Date range filters |
| Bookings CSV | GET | `{BASE}/reports/bookings/export/csv` | `view_reports` | UTF-8 CSV download |
| Financial summary | GET | `{BASE}/reports/financial-summary` | `view_financials` | |
| Expenses report | GET | `{BASE}/reports/expenses` | `view_financials` | |
| Expenses CSV | GET | `{BASE}/reports/expenses/export/csv` | `view_financials` | UTF-8 CSV download |
| Inventory report | GET | `{BASE}/reports/inventory` | `manage_inventory` | |
| Client statement | GET | `{BASE}/reports/client-statement/{id}` | `view_financials` | |

### 5.10 Users & Roles

| Action | Method | URL | Permission | Body / Notes |
|---|---|---|---|---|
| Users list | GET | `{BASE}/users` | `manage_users` | |
| User detail | GET | `{BASE}/users/{id}` | `manage_users` | |
| Create user | POST | `{BASE}/users` | `manage_users` | `{ "name", "username", "email", "password", "role_id" }` |
| Update user | PUT | `{BASE}/users/{id}` | `manage_users` | editable user fields |
| Deactivate user | POST | `{BASE}/users/{id}/deactivate` | `manage_users` | |
| Roles | GET | `{BASE}/roles` | `manage_users` | |
| Permissions | GET | `{BASE}/permissions` | `manage_users` | |
| User permissions | GET | `{BASE}/users/{id}/permissions` | `manage_users` | |

### 5.11 Settings

| Action | Method | URL | Permission |
|---|---|---|---|
| Get settings | GET | `{BASE}/settings` | `manage_settings` |
| Update settings | PUT | `{BASE}/settings` | `manage_settings` |

### 5.12 Profile (current user)

| Action | Method | URL | Permission | Body / Notes |
|---|---|---|---|---|
| Get profile | GET | `{BASE}/profile` | — | |
| Update profile | PUT | `{BASE}/profile` | — | `{ "name", "email", "phone" }` |
| Change password | POST | `{BASE}/profile/password` | — | `{ "old_password", "new_password", "confirm_password" }` |

### 5.13 Public (no token)

| Action | Method | URL | Permission | Notes |
|---|---|---|---|---|
| Confirm (view) | GET | `{BASE}/public/confirm/{token}` | Public | Booking confirmation page data |
| Confirm (submit) | POST | `{BASE}/public/confirm/{token}` | Public | Submit confirmation |

### 5.14 Misc

| Action | Method | URL | Permission | Notes |
|---|---|---|---|---|
| Search | GET | `{BASE}/search?q=...` | — | Global search |
| Audit logs | GET | `{BASE}/audit-logs` | `view_audit_logs` | |
| i18n dictionary | GET | `{BASE}/i18n/{lang}` | Public | `lang` = `en` or `ar` |
| i18n set | POST | `{BASE}/i18n/set` | — | `{ "lang": "ar" }` |

---

## 6. Quick start checklist

1. Set `{BASE}` — live `https://awwadevents.com/api/v1`, or localhost / LAN IP for dev.
2. `POST {BASE}/auth/login` → copy `data.access_token`.
3. Add header `Authorization: Bearer <token>` to every request.
4. For lists, add `?page=1&per_page=20` (max 100).
5. Send dates as `DD/MM/YYYY`.

---

## 7. Permission reference

`view_dashboard`, `view_bookings`, `create_bookings`, `edit_bookings`, `cancel_bookings`,
`view_calendar`, `view_clients`, `manage_clients`, `view_financials`, `manage_setup`,
`manage_inventory`, `view_expenses`, `manage_expenses`, `record_payments`, `view_reports`,
`manage_users`, `manage_settings`, `view_audit_logs`.

`Administrator` role bypasses all of the above.

---

*Companion Postman collection: `docs/postman/AwwadMobile.postman_collection.json` (all 72 routes, login auto-captures the token).*
