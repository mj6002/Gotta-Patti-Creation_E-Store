# Supabase product admin setup

The storefront is static HTML, so it uses Supabase's browser client with the project's public URL and publishable (or legacy anon) key. Never put a `service_role` or secret key in this website.

## 1. Configure the browser client

In Supabase, open **Project Settings → API** and copy the Project URL and the public publishable key (or legacy anon key). Add them to `supabase-config.js`:

```js
window.GPC_SUPABASE_CONFIG = {
  url: "https://YOUR_PROJECT.supabase.co",
  anonKey: "YOUR_PUBLIC_PUBLISHABLE_OR_ANON_KEY",
};
```

These are public browser credentials; the database and Storage policies below enforce access.

## 2. Create the tables and policies

Open the Supabase **SQL Editor**, paste in `supabase-schema.sql`, and run it. This creates the products table, a public image bucket, and row-level security policies. Public visitors can read published products and product photos; only users listed in `gpc_admins` can change products or upload images.

## 3. Create your administrator

In Supabase, open **Authentication → Users** and create a user with the email and password you will use to sign in. Then run this in the SQL Editor, replacing the email:

```sql
insert into public.gpc_admins (user_id)
select id
from auth.users
where email = 'you@example.com'
on conflict (user_id) do nothing;
```

There is no public sign-up form. Only users explicitly added to `gpc_admins` have admin permissions.

## 4. Import and manage products

Deploy the updated site, then open `/admin.html` and sign in. On first use, select **Import existing gallery**; it adds the current image catalog without replacing any existing product edits. After import, add or edit products with a name, category, optional INR price, optional stock count, description, photo, and published status. Blank price means customers should enquire. Blank stock means inventory is not tracked.

Published changes appear on the storefront. Hidden products remain available in the admin dashboard but are not returned to public visitors.