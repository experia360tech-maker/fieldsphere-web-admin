# Unolo Clone – API Integration Guide for Frontend Developer

**Backend URL:** `https://recolor-camping-crisping.ngrok-free.dev`  
**API Base URL:** `https://recolor-camping-crisping.ngrok-free.dev/api/v1`

> Important: This is a temporary ngrok URL. Keep it in one configuration file so it can be changed easily.

## 1. General API Rules

- All API requests should use JSON.
- Login does not require authentication.
- All other endpoints require a Sanctum bearer token.
- Send `Accept: application/json` with every request.
- Send `Content-Type: application/json` for JSON request bodies.
- Never hardcode authentication tokens in frontend source code.

For authenticated requests, include:

```http
Authorization: Bearer YOUR_TOKEN
Accept: application/json
Content-Type: application/json
```

## 2. Authentication APIs

### Login

`POST /login`

```bash
curl -X POST "https://recolor-camping-crisping.ngrok-free.dev/api/v1/login" \
-H "Accept: application/json" \
-H "Content-Type: application/json" \
-d '{
  "email": "employee@example.com",
  "password": "password",
  "device_name": "web"
}'
```

Use the returned token for all protected API requests.

### Get Current User

`GET /me`

```bash
curl "https://recolor-camping-crisping.ngrok-free.dev/api/v1/me" \
-H "Accept: application/json" \
-H "Authorization: Bearer YOUR_TOKEN"
```

### Logout

`POST /logout`

```bash
curl -X POST "https://recolor-camping-crisping.ngrok-free.dev/api/v1/logout" \
-H "Accept: application/json" \
-H "Authorization: Bearer YOUR_TOKEN"
```

After logout, clear the saved token.

## 3. Attendance APIs

### Check In

`POST /attendance/check-in`

```bash
curl -X POST "https://recolor-camping-crisping.ngrok-free.dev/api/v1/attendance/check-in" \
-H "Accept: application/json" \
-H "Content-Type: application/json" \
-H "Authorization: Bearer YOUR_TOKEN" \
-d '{
  "latitude": 19.0760,
  "longitude": 72.8777,
  "note": "Office check-in"
}'
```

### Check Out

`POST /attendance/check-out`

```bash
curl -X POST "https://recolor-camping-crisping.ngrok-free.dev/api/v1/attendance/check-out" \
-H "Accept: application/json" \
-H "Authorization: Bearer YOUR_TOKEN"
```

### Attendance History

`GET /attendance`

```bash
curl "https://recolor-camping-crisping.ngrok-free.dev/api/v1/attendance" \
-H "Accept: application/json" \
-H "Authorization: Bearer YOUR_TOKEN"
```

Connect these APIs to the attendance screen, check-in button, check-out button, and attendance history.

## 4. Location APIs

### Save GPS Location

`POST /locations`

```bash
curl -X POST "https://recolor-camping-crisping.ngrok-free.dev/api/v1/locations" \
-H "Accept: application/json" \
-H "Content-Type: application/json" \
-H "Authorization: Bearer YOUR_TOKEN" \
-d '{
  "latitude": 19.0760,
  "longitude": 72.8777,
  "accuracy_m": 10
}'
```

Latitude and longitude are required.

### Get Latest Location

`GET /locations/latest`

```bash
curl "https://recolor-camping-crisping.ngrok-free.dev/api/v1/locations/latest" \
-H "Accept: application/json" \
-H "Authorization: Bearer YOUR_TOKEN"
```

## 5. Task APIs

### List My Tasks

`GET /tasks`

```bash
curl "https://recolor-camping-crisping.ngrok-free.dev/api/v1/tasks" \
-H "Accept: application/json" \
-H "Authorization: Bearer YOUR_TOKEN"
```

### Task Details

`GET /tasks/{id}`

```bash
curl "https://recolor-camping-crisping.ngrok-free.dev/api/v1/tasks/1" \
-H "Accept: application/json" \
-H "Authorization: Bearer YOUR_TOKEN"
```

### Update Task Status

`PATCH /tasks/{id}`

Allowed statuses:

- `pending`
- `in_progress`
- `completed`
- `cancelled`

```bash
curl -X PATCH "https://recolor-camping-crisping.ngrok-free.dev/api/v1/tasks/1" \
-H "Accept: application/json" \
-H "Content-Type: application/json" \
-H "Authorization: Bearer YOUR_TOKEN" \
-d '{"status":"in_progress"}'
```

The task list displays tasks assigned to the logged-in employee. An empty list means no task is currently assigned.

## 6. Client APIs

### List Clients

`GET /clients`

```bash
curl "https://recolor-camping-crisping.ngrok-free.dev/api/v1/clients" \
-H "Accept: application/json" \
-H "Authorization: Bearer YOUR_TOKEN"
```

### Create Client

`POST /clients`

```bash
curl -X POST "https://recolor-camping-crisping.ngrok-free.dev/api/v1/clients" \
-H "Accept: application/json" \
-H "Content-Type: application/json" \
-H "Authorization: Bearer YOUR_TOKEN" \
-d '{
  "name": "ABC Stores",
  "company": "ABC Pvt Ltd",
  "phone": "9999999999",
  "email": "contact@example.com",
  "address": "Mumbai",
  "notes": "Potential customer"
}'
```

### Client Details

`GET /clients/{id}`

```bash
curl "https://recolor-camping-crisping.ngrok-free.dev/api/v1/clients/1" \
-H "Accept: application/json" \
-H "Authorization: Bearer YOUR_TOKEN"
```

### Update Client

`PATCH /clients/{id}`

```bash
curl -X PATCH "https://recolor-camping-crisping.ngrok-free.dev/api/v1/clients/1" \
-H "Accept: application/json" \
-H "Content-Type: application/json" \
-H "Authorization: Bearer YOUR_TOKEN" \
-d '{"name":"ABC Stores Updated"}'
```

## 7. Visit APIs

### List Visits

`GET /visits`

```bash
curl "https://recolor-camping-crisping.ngrok-free.dev/api/v1/visits" \
-H "Accept: application/json" \
-H "Authorization: Bearer YOUR_TOKEN"
```

### Create Visit

`POST /visits`

```bash
curl -X POST "https://recolor-camping-crisping.ngrok-free.dev/api/v1/visits" \
-H "Accept: application/json" \
-H "Content-Type: application/json" \
-H "Authorization: Bearer YOUR_TOKEN" \
-d '{
  "client_id": 1,
  "latitude": 19.0760,
  "longitude": 72.8777,
  "notes": "Met the store manager",
  "outcome": "Follow-up required"
}'
```

### Visit Details

`GET /visits/{id}`

```bash
curl "https://recolor-camping-crisping.ngrok-free.dev/api/v1/visits/1" \
-H "Accept: application/json" \
-H "Authorization: Bearer YOUR_TOKEN"
```

## 8. Expense APIs

### List Expenses

`GET /expenses`

```bash
curl "https://recolor-camping-crisping.ngrok-free.dev/api/v1/expenses" \
-H "Accept: application/json" \
-H "Authorization: Bearer YOUR_TOKEN"
```

### Submit Expense

`POST /expenses`

```bash
curl -X POST "https://recolor-camping-crisping.ngrok-free.dev/api/v1/expenses" \
-H "Accept: application/json" \
-H "Content-Type: application/json" \
-H "Authorization: Bearer YOUR_TOKEN" \
-d '{
  "category": "Travel",
  "amount": 250,
  "expense_date": "2026-12-16",
  "description": "Local travel"
}'
```

The current controller also accepts an optional `receipt` field. Confirm its upload format with the backend developer before implementing receipt uploads.

### Expense Details

`GET /expenses/{id}`

```bash
curl "https://recolor-camping-crisping.ngrok-free.dev/api/v1/expenses/1" \
-H "Accept: application/json" \
-H "Authorization: Bearer YOUR_TOKEN"
```

## 9. Leave APIs

### List Leave Requests

`GET /leaves`

```bash
curl "https://recolor-camping-crisping.ngrok-free.dev/api/v1/leaves" \
-H "Accept: application/json" \
-H "Authorization: Bearer YOUR_TOKEN"
```

### Submit Leave Request

`POST /leaves`

```bash
curl -X POST "https://recolor-camping-crisping.ngrok-free.dev/api/v1/leaves" \
-H "Accept: application/json" \
-H "Content-Type: application/json" \
-H "Authorization: Bearer YOUR_TOKEN" \
-d '{
  "leave_type": "Casual",
  "start_date": "2027-01-10",
  "end_date": "2027-01-11",
  "reason": "Personal work"
}'
```

### Leave Details

`GET /leaves/{id}`

```bash
curl "https://recolor-camping-crisping.ngrok-free.dev/api/v1/leaves/1" \
-H "Accept: application/json" \
-H "Authorization: Bearer YOUR_TOKEN"
```

## 10. Complete API Endpoint List

| Module | Method | Endpoint |
|---|---|---|
| Authentication | POST | `/login` |
| Authentication | GET | `/me` |
| Authentication | POST | `/logout` |
| Attendance | POST | `/attendance/check-in` |
| Attendance | POST | `/attendance/check-out` |
| Attendance | GET | `/attendance` |
| Location | POST | `/locations` |
| Location | GET | `/locations/latest` |
| Tasks | GET | `/tasks` |
| Tasks | GET | `/tasks/{id}` |
| Tasks | PATCH/PUT | `/tasks/{id}` |
| Clients | GET | `/clients` |
| Clients | POST | `/clients` |
| Clients | GET | `/clients/{id}` |
| Clients | PATCH/PUT | `/clients/{id}` |
| Visits | GET | `/visits` |
| Visits | POST | `/visits` |
| Visits | GET | `/visits/{id}` |
| Expenses | GET | `/expenses` |
| Expenses | POST | `/expenses` |
| Expenses | GET | `/expenses/{id}` |
| Leaves | GET | `/leaves` |
| Leaves | POST | `/leaves` |
| Leaves | GET | `/leaves/{id}` |

## 11. Frontend Screen Mapping

| Frontend screen | API to integrate |
|---|---|
| Login | `POST /login` |
| Profile | `GET /me` |
| Logout | `POST /logout` |
| Attendance | `GET /attendance` |
| Check-in | `POST /attendance/check-in` |
| Check-out | `POST /attendance/check-out` |
| Task list | `GET /tasks` |
| Task details | `GET /tasks/{id}` |
| Task status | `PATCH /tasks/{id}` |
| Client list | `GET /clients` |
| Add client | `POST /clients` |
| Client details | `GET /clients/{id}` |
| Edit client | `PATCH /clients/{id}` |
| Visit history | `GET /visits` |
| Add visit | `POST /visits` |
| Expense list | `GET /expenses` |
| Submit expense | `POST /expenses` |
| Leave list | `GET /leaves` |
| Apply leave | `POST /leaves` |
| GPS tracking | `POST /locations` |

## 12. Error Handling

| HTTP status | Meaning | Frontend action |
|---|---|---|
| 200 | Success | Display returned data |
| 201 | Created | Show success and refresh list |
| 401 | Unauthorized | Clear token and redirect to login |
| 403 | Forbidden | Show permission message |
| 404 | Not found | Show not-found message |
| 409 | Conflict | Display API message |
| 422 | Validation error | Display field errors |
| 500 | Server error | Show generic error |

Note: Some create endpoints have returned HTTP 200 in testing despite controller code specifying 201. Treat both 200 and 201 as successful responses.

## 13. APIs Not Yet Available

Do not build frontend functionality that depends on these until the backend developer adds the endpoints:

- Employee management APIs.
- Admin dashboard and reporting APIs.
- Admin task assignment APIs.
- Expense approval/rejection APIs.
- Leave approval/rejection APIs.
- Visit update/delete APIs.
- Full location history API.

The current task API supports listing, viewing, and updating assigned tasks. It does not provide task creation or assignment.

## 14. Frontend Developer Checklist

- [ ] Configure the API base URL centrally.
- [ ] Create/reuse a shared API client.
- [ ] Implement login and token handling.
- [ ] Implement profile loading and logout.
- [ ] Integrate attendance APIs.
- [ ] Integrate task APIs.
- [ ] Integrate client APIs.
- [ ] Integrate visit APIs.
- [ ] Integrate expense APIs.
- [ ] Integrate leave APIs.
- [ ] Integrate GPS location APIs where needed.
- [ ] Handle loading, empty, validation, and error states.
- [ ] Test all screens using an employee account.
- [ ] Do not hardcode demo credentials or tokens.

**Important:** The backend currently has 24 registered API routes. This document covers those routes only. The temporary ngrok URL may change when the tunnel restarts.
