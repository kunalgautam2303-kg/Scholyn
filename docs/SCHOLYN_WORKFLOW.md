# Scholyn Workflow

Scholyn is a secure Career Guidance Management Platform for Schools.

## Public Website

No login is required for:

- Home
- Career Library
- College Library
- Exam Library
- Career Tools
- About Scholyn
- School Partnership
- Contact

Students can browse educational content without signing in.

## Login Roles

Only four roles are supported:

1. Admin
2. School
3. School Counselor
4. Student

There is no university login and no independent counselor login.

## School Offer

If a school partners with Scholyn and conducts at least one Career Fair with Scholyn during the academic year, the School Dashboard remains free for the following year.

If the school does not conduct a Scholyn Career Fair, the future paid model can be:

- Annual Platform Fee: INR 5,000
- Student Fee: INR 100 per student per year, when subscriptions are introduced

## School Registration

School submits:

- School Name
- Principal Name
- Career Counselor Name, optional
- Email
- Mobile Number
- Website
- Address
- Number of Students

Default status: pending_approval.

The system generates a unique school code, for example SCH-4728.

## Counselor Registration

Counselors register only through a registered school.

Required fields:

- School Code
- Name
- Email
- Mobile
- Password

The counselor account is linked to the school.

## Student Registration

Students register only through a registered school.

Required fields:

- School Code
- Name
- Class
- Stream, if applicable
- Email
- Mobile
- Password

The student account is linked to the school and school counselor.

## Dashboards

Admin Dashboard:

- Dashboard
- Schools
- Students
- Counselors
- Career Fair Requests
- Workshop Requests
- Payments
- Notifications
- Reports
- Support Tickets
- Platform Analytics
- Settings

School Dashboard:

- School Profile
- Student Database
- Counselor Management
- Career Fair
- Workshop Requests
- Reports
- Notifications
- Subscription Status

Counselor Dashboard:

- My Students
- Student Profiles
- Counseling Notes
- Follow-ups
- Career Roadmaps
- Parent Meeting Notes
- Documents
- Reports
- Calendar

Student Dashboard:

- My Profile
- Saved Careers
- Saved Colleges
- Saved Exams
- Career Roadmap
- Counseling History
- Book Appointment
- Notifications

## Schools Without a Counselor

Students can still register using the school code.

If they request counseling:

- College or Course Consultation: INR 100
- Complete Career Counseling: INR 500

After payment, admin assigns one of Scholyn's counselors. The completed report is stored in the student's profile.

## Data Architecture

Primary database: Firebase Firestore.

Firestore stores users, schools, students, counselors, notes, bookings, requests, dashboards, payments, and reports.

Google Sheets should only be used as an admin copy for monitoring and reporting. Do not store passwords in Google Sheets.

Suggested sheets:

- Schools
- Counselors
- Students
- Counseling Bookings
- Career Fair Requests

Passwords must remain inside Firebase Authentication only.
