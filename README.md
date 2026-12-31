# Home Finder

Type an item name on your phone and see exactly where it is: `Garage > Shelf B > Bin 04`.

Built with Next.js, TypeScript, Tailwind and Supabase. Installs on a phone like an app.

**Features:** login and family invites, rooms / storage spots / containers, items with photos, receipts
and manuals, typo-tolerant search with filters and voice, move history, floor plan and wall views, QR
labels, bulk add, CSV import and export, check-outs, alerts, declutter list, shopping list, insurance
report, and sample data you can delete in one tap.

## Put it online (about 20 minutes, free plans)

### 1. Supabase: database, login and photos

1. Create an account at [supabase.com](https://supabase.com) and click **New project**. Pick a region
   near you and save the database password somewhere safe.
2. Open **SQL Editor > New query**. Copy everything in
   [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql), paste it, and click **Run**.
   It should say *Success*. This creates the tables, the security rules and the private photo storage.
3. Open **Authentication > Sign In / Providers > Email** and turn **Confirm email** off. Invite links
   already prove who is joining, and Supabase's built-in email sender only allows a few messages an hour.
4. Open **Project Settings > API Keys** and copy the **publishable key** (`sb_publishable_…`).
   Copy the **Project URL** from **Project Settings > Data API**.

Never use the *secret* or *service_role* key in this app.

### 2. Vercel: hosting

1. Create an account at [vercel.com](https://vercel.com) with your GitHub login.
2. Click **Add New > Project** and import this repository.
3. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = your publishable key
4. Click **Deploy**. You get an address such as `https://home-finder-xyz.vercel.app`.
5. Back in Supabase, open **Authentication > URL Configuration** and set **Site URL** to that address.

### 3. First sign in

**Do this right after deploying.** The first person to sign up creates the household and becomes its
owner. Everyone after that needs an invite link from **Settings > Invite family**.

### 4. Install on your phone

- **iPhone:** open the address in Safari, tap **Share**, then **Add to Home Screen**.
- **Android:** open it in Chrome, tap **⋮**, then **Install app** (or **Add to Home screen**).

## Using the maps

- **Map** tab: your home as a floor plan. Tap a room or spot to see its contents. Tap **Arrange**, then tap
  a block and drag it; drag the blue corner to resize.
- **Wall view** (from the map, a room or an item): shelves, cabinets, pegboard and floor areas on the back,
  left, right and front walls, with numbered bins. In **Arrange** mode you can also send a spot to another wall.
- On an item page, **Show on map** and **Show on wall** light up where it is.

## Everyday extras (the More tab)

- **QR labels:** print them from your live address, because the code holds that address. Scanning opens
  the phone's browser, so sign in there once (on iPhone, Safari keeps its own sign-in, separate from the installed app).
- **Bulk add:** choose one place, paste one item per line.
- **CSV:** export for a backup or to edit in a spreadsheet. Importing adds items; it does not update existing ones.
- **Shopping list:** set “Low-stock at” on an item and it appears once the quantity reaches that number.
- **Insurance report:** add prices to items, then **Print or save as PDF**. If nothing happens in the installed
  iPhone app, open the address in Safari and print from there.

## Run it on your computer (optional)

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in your two values
npm run dev                  # http://localhost:3000
```

`.env.local` stays on your computer; git ignores it.

## Tests

```bash
npm test            # search, including typos
npm run lint
npm run typecheck
```

The security test needs a local Supabase (requires Docker) and wipes its local database:

```bash
npx supabase start
npx supabase db reset
npm run test:security   # with .env.local pointing at the local Supabase
```

## Privacy

- Row-level security: only members of your household can read or change its data.
- Photos and receipts are in a private bucket and are shown through links that expire within a day.
- Each phone keeps a copy of the item list so search is instant. Signing out deletes it.
