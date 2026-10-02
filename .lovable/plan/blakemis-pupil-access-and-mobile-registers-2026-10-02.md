# BlakeMIS pupil access and mobile registers

## What will change
- Rename the product throughout the visible interface and page metadata from VerdantMIS to BlakeMIS.
- Use the supplied paintbrush logo in the app header and landing/sign-in screens, with a matching favicon.
- Replace the emerald accent system with a warm gold-led palette sampled from the logo while preserving readable status colours.
- Add a pupil-specific signed-in experience: pupils land on their own page showing positive points, attendance, and their timetable; staff keep the full management interface.
- Add secure staff controls to link or create pupil accounts without exposing other pupils’ records.
- Build a dedicated mobile register view inspired by the supplied references: class details, attendance summary, large pupil rows, “Set all” options, pupil mark choices, and a fixed save action.
- Keep the existing dense multi-period register unchanged for desktop.

## Technical details
- Reuse the existing `students.user_id`, role table, and row-level access rules; add only the secure account-linking flow needed for staff.
- Gate navigation and redirects by role so pupil users cannot enter staff tools.
- Store the uploaded logo through the project asset system and derive a small real favicon from it.
- Implement mobile/desktop register variants with responsive visibility so they share the same marks and save operation.
- Update route metadata and validate both desktop and mobile views, authentication behavior, and the final build.
