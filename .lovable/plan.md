# Register, pupil login and timetable refinements

## What will change
- Show present attendance marks in green wherever register marks are displayed, including desktop, mobile and seating-plan registers.
- Remove the dark tile behind the transparent BlakeMIS logo in the header, home page and sign-in page.
- Add previous and next pupil controls on pupil profiles so staff can move through the roll without returning to the pupil list.
- Let staff generate a pupil login automatically using the pupil's first name, surname initial, a random friendly word and two digits, while still allowing manual details.
- Add print controls and clean print layouts to both the main timetable and each pupil's timetable.

## Technical details
- Reuse the existing semantic success colour for present marks.
- Generate credentials securely on the server, keep the authentication email internal, and return the generated sign-in name and one-time password for staff to copy.
- Resolve neighbouring pupils from the existing pupil query and disable navigation at the ends of the list.
- Extend the existing print stylesheet rather than creating a separate timetable page.
- Verify the build and inspect the affected screens at desktop and mobile sizes.
