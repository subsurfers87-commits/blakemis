<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Pupil usernames map internally to `<username>@pupil.blakemis.local` so pupils can sign in without managing email addresses.
- Pupil login passwords are kept in `pupil_logins` (staff-only SELECT, written only by server functions) so staff can look them up again; every create/reset/remove path must update it.
- Register cursor state follows mark-cell focus separately from the pupil detail panel, so keyboard navigation moves the pupil and period highlight without opening or resizing the panel.
- Detention and projector registers share RegisterMarkCell for keyboard marking and pupil navigation; projector mode shows only the selected period and hides pupil details.
- The phone app lives in `expo/` and reads/writes only through zod-declared operations in `src/routes/api/public/` (generated client `expo/lib/api.gen.ts`), because installed builds keep calling the shapes they shipped with; shared DTOs live in `src/lib/api-schemas/`.
