# BlakeMIS

### Lovable AI Project Prompt: VerdantMIS (Production-Ready School MIS)

**Project Name:** VerdantMIS  

**Goal:** Build a clean, browser-based School Management Information System (MIS) inspired by Bromcom's UI structure and workflows. Designed for real-world data entry, it uses white background cards (`#FFFFFF`), a light slate backdrop (`#F8FAFC`), deep slate typography (`#0F172A`), and vibrant emerald green primary accents (`#059669`).

---

### 🚫 Data Handling: Blank Production State (No Mock/Fake Data)

* **Empty Database State:** The system must start completely empty (0 students, 0 classes, 0 users beyond a default setup Admin account).

* **Live Data Entry Forms:** All UI views (Registers, Timetables, Behaviour, Detentions, Homework) must feature empty state prompts with clear buttons to "Add New", "Import via CSV", or "Create Record".

* **Data Persistence:** Use local database persistence (Supabase / PostgreSQL) so all user-entered data, classes, attendance marks, homework, and seating layouts save and reload accurately.

---

### 🎨 UI & Layout Specifications (Bromcom Replica)

#### 1. Register & Class Top Header

* **Action Toolbar:** Primary **Save** button (emerald green), **Close**, **Undo**, and **Actions** dropdown menu.

* **Class & Period Metadata:** Live header displaying date selector, current period, class code, assigned room, teacher name, and real-time attendance counter (e.g., `0 of [Total] Present`).

* **Class Dropdown & Utilities:** Dropdown menu to switch active classes, toggles for **Projector Mode** and **New Interface**, and action buttons for **"Take Register"** and **"Print Blank Register"**.

* **Quick Tools Ribbon:** Horizontal toolbar with buttons for `Dinner`, `Add Note`, `Comment`, `Assessment`, `Behaviour`, `Seating Plan`, `Protect`, and Video.

#### 2. Interactive Multi-Period Register Grid

* Multi-period timeline matrix (`/`, `L`, `N`, `I`, `M`, `C`, `E`) with active column highlighting.

* Paired with a right-hand collapsible Student Detail Panel showing student photo/placeholder, full name, DOB, admission number, and house allocation upon clicking a row.

#### 3. Dual Device Layouts

* **Desktop Web:** Information-dense, multi-column grid layout built for desktop/interactive whiteboard use.

* **Mobile App View:** Single-column layout with a fixed bottom navigation bar (Home, Timetable, Register, Behaviour, Homework, Profile) for touch-based attendance and behavior entry.

---

### 📚 Homework & Assignment Module

#### 1. Teacher Homework Management

* **Assignment Creation Modal:**

  * Assign homework directly from the class view or teacher dashboard.

  * Fields: Title, Description, Subject/Class selector, Issue Date, Due Date, Estimated Duration (mins), and Max Marks/Grade scale.

  * Attachment Support: Upload resource files, worksheets, or external URL links.

* **Submission Tracker & Markbook Integration:**

  * Grid view showing enrolled students and submission statuses: **Pending**, **Submitted**, **Late**, or **Graded**.

  * Teacher grading interface to input scores, feedback comments, and push results directly into the subject markbook.

#### 2. Student & Parent Homework Portals

* **Student Homework Planner:**

  * Interactive checklist showing upcoming assignments ordered by due date.

  * Status badges (**Due Today**, **Overdue**, **Completed**).

  * Direct file upload feature for digital assignment submissions.

* **Parent View:** Read-only timeline displaying active tasks, submission dates, and teacher feedback to ensure accountability at home.

---

### 🪑 Custom Interactive Seating Plan Builder

* **Visual Grid & Canvas:** A drag-and-drop classroom layout designer for each assigned room/class.

* **Layout Customisation:**

  * Define room dimensions and grid snap settings.

  * Add, rotate, resize, and position teacher desks, student desks (single or paired blocks), doors, whiteboards, and windows.

  * Save room templates (e.g., "Room 12 - Rows", "Room 12 - Groups") and assign them to specific teaching classes.

* **Student Placement & Roster Sync:**

  * Unassigned student sidebar listing all enrolled students in the selected class.

  * Drag student cards onto specific desk coordinates.

  * Auto-arrange tools: "Alphabetical", "Boy/Girl Alternating", or "Randomise".

* **Interactive Seating Register:**

  * Taking a register directly from the seating plan: click on a student's desk avatar to cycle through attendance marks (`Present`, `Late`, `Absent`).

  * Quick-action overlays on desks to log positive praise points or negative behavior incidents instantly.

---

### 🛠️ Account Hierarchy & Credential Management

* **Role-Based Access Control:** Configurable user tiers: **Admin/SLT**, **Teacher**, **Student**, and **Parent**.

* **Admin Controls:** Create/edit/delete teacher accounts, manage department assignments, and issue system-wide password resets.

* **Teacher Controls:** View enrolled student profiles in their assigned classes and issue instant password resets or temporary 6-digit access PINs.

* **Bulk Import & Printing:**

  * **CSV Bulk Student Importer:** Field mapping tool (First Name, Last Name, DOB, Gender, Year Group, Tutor Group, Admission No, Parent Contact) with pre-import validation.

  * **Printable Paper Registers:** "Print Blank Register" generator outputting clean A4/PDF physical register sheets complete with mark legends and signature fields.

---

### ⚡ Advanced School Operations

1. **Daily Centralised Detention Register:**

   * Single-page dashboard listing all students assigned a detention for the day (Break, After School, Headteacher).

   * Status actions: **Attended**, **Failed to Attend**, **Late**, **Rescheduled**.

   * Automated escalation: Marking "Failed to Attend" automatically moves the student to a higher-tier detention on the next active school day.

2. **Pastoral & Safeguarding Tools:**

   * **Persistent Absence Tracker:** Auto-flag students falling below 90% attendance.

   * **First-Day Absence Hub:** Centralised admin dashboard listing unexcused P1/AM absences for batch parent notification.

   * **On-Call / Medical Request Button:** Instant button on the register toolbar to request SLT/Duty team assistance to the room.

3. **Operations & Logistics:**

   * **Live Emergency Evacuation Register (Fire Drill Mode):** One-touch button flushing all active class registers into a real-time mobile checklist.

   * **Inter-House Leaderboard:** Real-time house point totals aggregated from positive conduct events.

   * **Medical & Consent Badges:** Visual indicators on seating plans/registers for severe allergies or media permissions.

---

### 🗄️ System Database Schema

Create relational database tables supporting full CRUD operations for:

* `Users` (ID, Name, Email, Role, PasswordHash, IsTemporaryPassword)

* `Students` (ID, FirstName, LastName, DOB, Gender, YearGroup, RollGroup, AdmissionNum, House)

* `Classes` (ID, ClassCode, Subject, TeacherID, RoomNum)

* `TimetableSlots` (ID, ClassID, DayOfWeek, PeriodNum, WeekType [A/B], Room)

* `AttendanceRecords` (ID, StudentID, ClassID, Date, Period, MarkCode, LateMinutes)

* `BehaviourEvents` (ID, StudentID, Type [Positive/Negative], Points, Category, Notes, LoggedBy, Timestamp)

* `Detentions` (ID, StudentID, ScheduledDate, DetentionType, Status, EscalatedFromID)

* `ClassroomLayouts` (ID, RoomNum, GridConfigJSON, FurnitureObjectsJSON)

* `SeatingAssignments` (ID, LayoutID, ClassID, StudentID, DeskX, DeskY)

* `HomeworkAssignments` (ID, ClassID, TeacherID, Title, Description, IssueDate, DueDate, MaxMarks, AttachmentURL)

* `HomeworkSubmissions` (ID, AssignmentID, StudentID, SubmissionDate, FileURL, Status, Grade, FeedbackNotes)

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://blakemis.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/5c567e9e-3c9d-4bbc-b1f8-5939552ea1e1).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
