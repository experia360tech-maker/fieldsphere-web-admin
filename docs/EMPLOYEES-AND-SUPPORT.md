# Employees and support

All paths below use the authenticated Laravel API under `/api/v1`. Check the target deployment before enabling writes. This frontend repository does not deploy Laravel or run database migrations.

## Employee directory

Open **Employees** to search the displayed page by name, code, team or manager. Select **View** to open a profile. Company admins can create accounts. Managers can view their permitted employees. Custom roles can restrict directory access further.

For **Add Employee**, provide a name, email and password. Leave the employee code blank for automatic numbering or enter a company-specific code. The success screen shows the code returned by the server.

### Import a spreadsheet

1. Open **Employees → Tools and actions → Bulk employee import**. Download the CSV template.
2. Keep headings in row 1. Fill in up to 100 employees. Save as CSV or Excel `.xlsx`. Only the first worksheet is read.
3. Upload the file. Review names, email addresses, roles and codes. Select **Validate employees**.
4. Correct flagged rows in the source file, then upload and validate again. Row numbers refer to the spreadsheet, including the header and any blank rows.
5. Select **Import employees** after all rows pass. Review the returned names and employee codes. If a connection fails during import, check the directory before retrying.

| Columns | Requirements |
|---|---|
| `name`, `email`, `password` | Required for every row. Use a unique password of 8–72 characters, at most 72 bytes. |
| `employee_code` | Optional. Leave blank for automatic generation. |
| `role`, `status` | Optional. Roles are employee, manager or admin. Status is active or inactive. |
| `phone`, `department`, `designation`, `joining_date` | Optional. Use YYYY-MM-DD for dates. |
| `team_id`, `manager_id` | Optional numeric IDs within the company. |

Format passwords, phone numbers and codes as text to preserve leading zeros. The spreadsheet contains credentials. Keep it private, avoid sharing screenshots of the file and remove it when no longer needed. The browser parses the file locally. Validation and import both send employee data, including passwords, to the configured API. Passwords are excluded from the UI preview and result table.

| Endpoint | Frontend behavior |
|---|---|
| GET `/employees` and `/employees/{id}` | Display employee_code, team_name and manager_name from the nested employee profile. |
| POST `/employees` | Omit a blank code and display the returned employee.employee_code. |
| POST `/employees/import/validate` | Send an employees array. Check valid, invalid and errors. The backend numbers data rows from 1. |
| POST `/employees/import` | Submit validated rows. Display imported and employees. Map Laravel field errors such as employees.0.email back to spreadsheet rows. |

## Internal Helpdesk

The sidebar counts unread tickets. Each ticket shows its own new updates, which may include an opening, assignment or reply. The backend decides visibility and counts for each reader. The visible tab polls every 15 seconds. Viewing the queue alone leaves unread updates intact.

- `GET /helpdesk/unread-count` returns unread_tickets and unread_messages.
- `GET /helpdesk/tickets` returns paginated tickets with unread counts and previews.
- `GET /helpdesk/tickets/{id}` returns ticket details, read state and paginated history, newest first.
- When the newest event on page 1 is visible, `POST /helpdesk/tickets/{id}/read` sends last_read_event_id. A failed acknowledgement offers a retry.

The shared database needs the Laravel `ticket_reads` migration. If a ticket saves but the queue fails, check migration status before creating it again.

## Platform Support

Company admins can create and filter tickets, read conversations, refresh replies and reopen resolved tickets. Only the Super Admin can resolve them. The conversation shows Super Admin messages on the left and company messages on the right, oldest first within each page. Timestamps display in IST. The client treats unzoned Laravel timestamps as UTC.

- `GET /support/tickets` accepts page and optional status (open, in_progress or resolved).
- `POST /support/tickets` accepts subject and message.
- `GET /support/tickets/{id}?page=1` returns the latest page of messages.
- `POST /support/tickets/{id}/reply` and `POST /support/tickets/{id}/reopen` accept message.

## Shared environment checks

Use authorized test accounts and disposable records. Confirm the following after the backend deployment.

- Create an employee without a code and verify the returned code in the list and profile. Check team and manager names.
- Validate a duplicate email and a missing password. Confirm validation creates no accounts. Import valid CSV and XLSX batches with automatic and manual codes.
- Check that managers cannot import employees. Confirm role-specific directory visibility.
- Exchange Internal Helpdesk replies between two users. Verify independent badges and read state after reload.
- Exchange Platform Support replies with a Super Admin, verify IST and pagination, then reopen a resolved ticket.
