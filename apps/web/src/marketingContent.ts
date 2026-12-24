import {Navigation, Clock3, ClipboardCheck, Users, CalendarDays, Wallet, BarChart3, Route, MapPin, Target, Shield} from 'lucide-react';

type Feature = [title:string, summary:string, icon:typeof Users, slug:string, tools:string[], example:string];

export const featureCards: Feature[] = [
  ['Attendance & shifts','Plan shifts, review punch photos and resolve missed punches.',Clock3,'attendance',
    ['Shift rosters','Punch history','Correction requests'],
    'When someone misses a punch, compare their shift with the recorded times and photo. Review the correction request before closing the day.'],
  ['GPS tracking','See where the team is working and review the route each person took.',Navigation,'tracking',
    ['Live locations','Route history','Geofences'],
    'When a customer asks about a visit, check the last recorded position and route. For sites with a geofence, review the time recorded inside the boundary.'],
  ['Beat planning','Group regular customer stops into repeat routes and check which stops are complete.',Route,'beats',
    ['Recurring routes','Customer stops','Stop completion'],
    'Build a weekly beat for the retailers in one area. At the end of the run, check which shops still need a visit and plan the next trip.'],
  ['Clients & leads','Keep track of prospects, customer details and the locations your team visits.',Users,'clients',
    ['Lead records','Client directory','Customer locations'],
    'Before assigning a new territory, review local leads and existing accounts. Use the saved client locations to group nearby visits.'],
  ['Customer visits','Schedule appointments and capture notes and photos at each stop.',MapPin,'visits',
    ['Visit plans','Rescheduling','Visit photos'],
    'If a store is closed, move the appointment to another day. After the visit, record what the customer requested and attach a photo for the next rep.'],
  ['Field tasks','Assign work to a team member and check what they completed.',ClipboardCheck,'tasks',
    ['Task assignments','Completion status','Work review'],
    'After a service call, assign a return visit to the technician responsible for the repair. Review the completed task before updating the customer.'],
  /* Hidden while inventory and ordering are off the sidebar.
  ['Stock & products','Check stock and look up product prices while speaking with a buyer.',Layers,'inventory',
    ['Product categories','Catalog pricing','Stock levels'],
    'When a retailer wants to reorder, find the product by category and check availability before confirming the quantity.'],
  ['Orders & payments','Book customer orders, record payments and see what buyers still owe.',Wallet,'orders',
    ['Order entry','Payment records','Outstanding balances'],
    'If a buyer pays part of an order on delivery, record the amount received. Check the outstanding balance before the next collection visit.'],
  */
  ['Sales targets','Compare sales with individual and team goals to guide follow-ups.',Target,'targets',
    ['Individual goals','Team targets','Progress tracking'],
    'At the weekly sales meeting, compare each rep’s results with their target. Review open leads together and choose which customers to call next.'],
  ['Leave management','Set leave allowances and review requests alongside team schedules.',CalendarDays,'leaves',
    ['Leave types','Allowances','Approval decisions'],
    'When two people request the same day off, check their allowances and the shift roster. Arrange coverage for scheduled visits before approving leave.'],
  ['Expenses & mileage','Set mileage policies and review receipts for field expenses.',Wallet,'expenses',
    ['Expense policies','Receipts','Claim approvals'],
    'After a day on the road, submit travel costs with supporting receipts. Managers can check the claim against company policy before approving it.'],
  ['Performance reports','Review daily activity and export reports for team meetings.',BarChart3,'reports',
    ['Daily activity','Performance reviews','Report exports'],
    'Start the morning meeting with yesterday’s activity report. Compare completed work with the visit plan and identify stops that need another appointment.'],
];

export const publicPages: Record<string, Feature> = {
  solutions:['Solutions for field teams','Sales reps, service crews and office managers each have a different part to play in a customer visit.',Users,'solutions',
    ['Field sales','On-site service','Workforce management'],
    'Sales teams plan routes and follow up with leads. Service teams document visits and assign follow-up tasks. Managers check coverage, review expenses and compare results with targets.'],
  integrations:['Maps, notifications & exports','Use location records, device notifications and downloaded reports in your daily routine.',Navigation,'integrations',
    ['Location maps','Push notifications','Report downloads'],
    'Review routes on the map, enable notifications on supported devices and download performance reports for your team’s review.'],
  resources:['Getting started with FieldSphere','Register your company, set up teams and choose what each role can access.',Shield,'resources',
    ['Teams','Custom roles','Shift planning'],
    'Add employees and assign their roles. Create a shift, save a customer location and schedule the first visit. After the visit, review the notes and photos with your team.'],
  support:['Get help with FieldSphere','For sign-in or permission issues, contact the person who manages FieldSphere at your company.',Shield,'support',
    ['Account access','Role permissions','Internal Helpdesk tickets'],
    'If you can sign in and have Internal Helpdesk access, open a ticket with the screen name, what you tried and any error message. Leave passwords and verification codes out of the ticket.'],
};

type Guide = {
  heading: string;
  steps: [string, string][];
  related: string[];
};

export const guides: Record<string, Guide> = {
  attendance: {
    heading: 'How to record a shift and fix a missed punch',
    steps: [
      ['Set the shift', 'In Shifts & Roster, choose the employee and work date. Enter the start and end times and the minutes required for a half or full day.'],
      ['Record the workday', 'Open Attendance to check in at the start of the shift. Allow location access when prompted. Check out when work ends and check both times in the attendance record.'],
      ['Correct a missing time', 'Use the attendance record to request a correction. Enter the right time and explain what happened. Managers can review the request in Corrections.'],
    ],
    related: ['leaves','tracking'],
  },
  tracking: {
    heading: 'How to check a route and time on site',
    steps: [
      ['Find the last reported location', 'Open Live Tracking and check the timestamp beside the employee’s position. An older point may mean the device has stopped sending updates.'],
      ['Review the journey', 'In Route History, choose the employee and work date. Compare the recorded path with the stops on the day’s visit plan.'],
      ['Check a specific site', 'For a site already covered by a geofence, open Site History and select the date and location. To track a new site going forward, add its centre and radius in Geofences.'],
    ],
    related: ['beats','visits'],
  },
  beats: {
    heading: 'How to plan a recurring sales route',
    steps: [
      ['Prepare your stops', 'Open Clients and check the saved location for each shop. Correct missing or misplaced pins before planning the route.'],
      ['Build the beat', 'In Beat Planning, name the route, assign a rep and choose the first work date. Select the clients to include and set the repeat schedule and number of occurrences.'],
      ['Review the run', 'Compare completed stops with the original list. Check visit notes before scheduling another trip to a shop the rep could not reach.'],
    ],
    related: ['clients','visits'],
  },
  clients: {
    heading: 'How to turn an enquiry into a customer visit',
    steps: [
      ['Capture the enquiry', 'In Leads, enter the prospect’s name, company and contact details. Record where the enquiry came from, assign an owner and set the next follow-up date.'],
      ['Keep a record of the conversation', 'Add a follow-up note after each call. Include the product discussed, what the buyer needs and when you agreed to call again.'],
      ['Prepare the first visit', 'Convert the qualified lead to a client. In Clients, check the address and map pin, then schedule a visit for the agreed time.'],
    ],
    related: ['visits','beats'],
  },
  visits: {
    heading: 'How to document a customer visit',
    steps: [
      ['Schedule the appointment', 'Choose the customer in Clients and create a plan with the visit type and time. Check Visit Plans before leaving and reschedule if the customer is unavailable.'],
      ['Check in at the site', 'In Visits, select the client and link the scheduled plan. Capture your location and add notes or a photo to document the work.'],
      ['Record the outcome', 'Check out and describe the result. For example, record that the buyer requested a price list, then assign a task to send it by the agreed date.'],
    ],
    related: ['tasks','clients'],
  },
  tasks: {
    heading: 'How to assign work and verify completion',
    steps: [
      ['Define the job', 'In Tasks, give the job a specific title such as “Replace the display at Central Stores”. Choose the assignee, priority and due date.'],
      ['Choose what counts as completion', 'For work at a specific location, select a geofence. If the job needs confirmation, request supporting proof or a one-time code.'],
      ['Complete and review', 'The assignee opens the task, answers the required questions and submits any requested proof. The manager can then review the completed record.'],
    ],
    related: ['visits','reports'],
  },
  /* Hidden while inventory and ordering are off the sidebar.
  inventory: {
    heading: 'How to check availability before taking an order',
    steps: [
      ['Identify the exact item', 'Open Products and use the category and product details to distinguish similar items. Confirm the current price with the customer.'],
      ['Check the right warehouse', 'In Inventory, look up the product and warehouse that will supply the order. Compare the available quantity with the buyer’s request.'],
      ['Investigate a shortage', 'Review stock movements for that product and warehouse. If the quantity is low, agree on a smaller order or a later delivery before booking the sale.'],
    ],
    related: ['orders','targets'],
  },
  orders: {
    heading: 'How to book a sale and record a payment',
    steps: [
      ['Create the order', 'Open Orders & Payments, select the client and enter an order reference. Add the items and check the quantities against the buyer’s request.'],
      ['Record money received', 'Use the payment action for that order. Enter the amount received in the unit shown, select the payment method and add the transaction reference.'],
      ['Check what remains', 'Review the balance in Sales Reports. For a ₹5,000 order with ₹2,000 received, the amount still due should be ₹3,000.'],
    ],
    related: ['inventory','targets'],
  },
  */
  targets: {
    heading: 'How to review progress against a sales goal',
    steps: [
      ['Choose the period', 'Open Targets and select the period and date you want to review. Use the same period for the sales figures you compare.'],
      ['Compare like with like', 'Check whether the target belongs to a person or a team. Compare that group’s achievement with its goal to find the remaining gap.'],
      ['Plan the next calls', 'Review recent customer visits. Check Leads for upcoming follow-ups and agree which accounts the rep should contact first.'],
    ],
    related: ['clients','visits'],
  },
  leaves: {
    heading: 'How to request leave and arrange coverage',
    steps: [
      ['Check the policy', 'Administrators can set annual allowances and approval requirements in Leave Policies. Check which leave type applies to your request.'],
      ['Submit dates', 'In Leaves, select the leave type, enter the first and last dates and add a reason. Review the date range before submitting.'],
      ['Review the impact', 'Managers can compare the dates with Shifts & Roster and Visit Plans. Arrange coverage, record the decision and check whether a second approval is required.'],
    ],
    related: ['attendance','beats'],
  },
  expenses: {
    heading: 'How to submit a travel claim',
    steps: [
      ['Check the rules', 'Review Expense Policies for the relevant category, daily limit and vehicle rate. Keep receipts for costs incurred during the trip.'],
      ['Enter the trip', 'In Expenses, choose the category and expense date. For mileage, select the vehicle and distance source and check the kilometres claimed. Attach the relevant receipts.'],
      ['Review the claim', 'The reviewer compares the date, distance and supporting documents with the policy. Check the claim status for any further approval needed.'],
    ],
    related: ['tracking','reports'],
  },
  reports: {
    heading: 'How to prepare a weekly field review',
    steps: [
      ['Choose the dates', 'Open Reports and select the start and end of the workweek. Use a daily report if you need to investigate one particular shift.'],
      ['Check the underlying records', 'If a day shows fewer visits than planned, compare Visit Plans with Visits. Look for rescheduled appointments before counting missed stops.'],
      ['Export the results', 'Choose the report export action, confirm the date range and select a file format. Use the downloaded figures to agree on follow-up work with the team.'],
    ],
    related: ['visits','targets'],
  },
  solutions: {
    heading: 'How three teams coordinate a customer visit',
    steps: [
      ['Sales reps plan the route', 'Start in Beat Planning to group nearby customers. At each stop, record what the customer needs and schedule any follow-up work.'],
      ['Service crews handle follow-ups', 'If the buyer needs an installation, assign a task with a due date. The technician can record the visit outcome and provide a photo of the finished work.'],
      ['Managers review the day', 'Review missed stops and open tasks, then assign the next call to the person who owns the account.'],
    ],
    related: ['beats','tasks','visits','targets'],
  },
  integrations: {
    heading: 'How to use maps, alerts and downloaded reports',
    steps: [
      ['Connect location access', 'Open Live Tracking on the device used in the field. Allow location access when prompted and check the latest timestamp to confirm an update arrived.'],
      ['Enable browser notifications', 'Sign in on the device where you want alerts. Use the notification control and allow notifications in your browser. If previously blocked, review the site permissions first.'],
      ['Use reports in a spreadsheet', 'Open Reports, choose the date range and export format, then download the file. Open it in a compatible spreadsheet app and check the dates before comparing figures.'],
    ],
    related: ['tracking','reports'],
  },
  resources: {
    heading: 'How to set up your first field team',
    steps: [
      ['Create the workspace', 'Choose Register your company and complete the company and administrator details. If your company already has a workspace, sign in with the account your administrator created.'],
      ['Give people access', 'Set up Teams and define access in Custom roles. In Employees, choose Add Employee and assign each person the role that fits their work.'],
      ['Run the first shift', 'Schedule an employee in Shifts & Roster. Add a client with a location, plan a visit and ask the employee to record the outcome. Review the completed visit together.'],
    ],
    related: ['attendance','clients','visits','reports'],
  },
  support: {
    heading: 'How to resolve common access problems',
    steps: [
      ['If you cannot sign in', 'Check that you are using the email registered by your company. Ask your administrator to confirm the account is active before creating another account.'],
      ['If a menu or action is missing', 'Open My Permissions and check what your role allows. Tell your administrator the exact module and action you need, such as reviewing expense claims.'],
      ['If a location is out of date', 'Check your connection and the browser’s location permission. If the issue continues, include your device, browser and the last recorded time in an Internal Helpdesk ticket.'],
    ],
    related: ['tracking','attendance'],
  },
};
