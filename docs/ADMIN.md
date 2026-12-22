# Admin panel

`/admin` edits two things without touching code:

- **Homepage ring**: the cards that rotate on the homepage. Reorder them, add a clip
  (uploaded video over a cover image), an article or any link, a photo, a project, or an
  empty slot for a future video. The list holds up to 16 entries. Visitors do not see empty
  slots, or cards with no picture and no link, and a save needs at least 8 cards they can see.
- **Projects**: extra projects that follow the same template as the built-in ones. A saved
  project gets its own page at `/work/<slug>` and a place on the Work page.

The built-in projects (MedOS, asmm.ro, ListManager, DermaLens, Intent Pipeline) stay in
`src/content/projects.ts` and are edited in code.

## How it works

| Piece | On your machine (no keys set) | On the deployed site |
|---|---|---|
| Sign-in | none, and only from `localhost` | GitHub, limited to the logins in `ADMIN_GITHUB_LOGINS` |
| Saved content | written to `src/content/data/*.json` | committed to the same files through the GitHub API, which triggers a new deploy (one to two minutes) |
| Uploads | written to `public/uploads/` (gitignored, for trying things out) | sent from the browser straight to the Vercel Blob store |

Every save is checked on the server (`src/lib/admin/validate.ts`): the browser form is only
a convenience. Links must be a page of this site or `https://`, media must be a file of this
site or of the blob store (JPEG, PNG, WebP, AVIF, MP4 or WebM, never SVG), and each record is
rebuilt field by field before it is stored.

Unsaved changes are kept in the browser tab, so a reload, the Back button or a new sign-in
brings them back. Closing the tab drops them, after a warning.

Each save on the deployed site is one commit on the deploy branch, with the message
`chore(content): update homepage ring` or `chore(content): update projects`.

## Setting it up on Vercel

1. **Repository and project.** Push the repository to GitHub and import it in Vercel.
2. **Blob store.** In the Vercel project: Storage → Create → Blob, and connect it to the
   project. Vercel adds `BLOB_READ_WRITE_TOKEN` by itself.
3. **GitHub OAuth app.** GitHub → Settings → Developer settings → OAuth Apps → New.
   Homepage URL: the site address. Authorization callback URL:
   `https://<your-domain>/api/admin/callback`. Copy the client ID and generate a client
   secret → `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`.
4. **Content token.** GitHub → Settings → Developer settings → Fine-grained tokens → New.
   Repository access: only this repository. Permissions: Contents → Read and write.
   → `GITHUB_CONTENT_TOKEN`. Set `GITHUB_REPO` to `owner/name` and `GITHUB_BRANCH` to the
   branch Vercel deploys from.
5. **Who may sign in.** `ADMIN_GITHUB_LOGINS` is a comma-separated list of GitHub logins.
6. **Session secret.** `ADMIN_SESSION_SECRET` is at least 32 random characters, for example
   the output of `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
7. Add all of them under Vercel → Project → Settings → Environment Variables, then redeploy.

The variable names are listed in `.env.example`. Never commit their values.

When the site moves to its own domain, also set `NEXT_PUBLIC_SITE_URL` to the full address
(`https://…`): the sitemap, the canonical links and the share pictures use it.

If the sign-in variables are missing on the deployed site, or `ADMIN_SESSION_SECRET` is shorter
than 32 characters, `/admin` shows that it is not set up and every admin route refuses requests.

## Security

- The session is a signed cookie that lasts seven days. Scripts cannot read it, it is only sent
  to `/api/admin`, and never with a request that another site started.
- The allow list is checked on every request: removing a login from `ADMIN_GITHUB_LOGINS` and
  redeploying locks that person out. Changing `ADMIN_SESSION_SECRET` ends every session.
- The list holds logins, not account numbers. If you rename your GitHub account, update the list
  at once, because GitHub lets someone else take the old name.
- Signing out clears the cookie in that browser. It does not cancel a copy of it.
- Fine-grained tokens expire. When a save says that GitHub refused the content token, create a
  new one and replace `GITHUB_CONTENT_TOKEN`.
- `next dev` also answers other machines on the network. The panel refuses them, but someone who
  forges the request headers could still get in, so use `npx next dev -H localhost` on a network
  you do not trust.
- Unexpected errors are written to the server log only; the panel shows a short message.

## Limits

- Images: JPEG, PNG, WebP or AVIF, up to 8 MB. Clips: MP4 or WebM, up to 80 MB. The content of
  the file is checked, not only its name: a HEIC photo renamed to `.jpg` is refused.
- A clip needs a cover image; it plays muted while its card is hovered.
- Two people saving at the same time: the last save wins.
- Removing a project that is still on the ring drops its card from the homepage; remove the
  card too the next time you save the ring.
