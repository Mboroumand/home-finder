-- Home Finder database. Run once in Supabase: SQL Editor > New query > paste > Run.

create extension if not exists pgcrypto with schema extensions;

-- ---------- Household ----------
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households on delete cascade,
  user_id uuid not null unique references auth.users on delete cascade,
  display_name text not null,
  role text not null default 'member' check (role in ('owner','member')),
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table public.household_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  email text not null,
  token_hash text not null unique,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- Locations: rooms, spots, containers ----------
create table public.locations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  parent_id uuid,
  kind text not null check (kind in ('room','spot','container')),
  name text not null check (btrim(name) <> ''),
  sort_order int not null default 0,
  photo_path text,
  spot_type text check (spot_type in ('shelf','cabinet','drawer','pegboard','floor','other')),
  bin_number int,
  qr_code text not null unique default encode(extensions.gen_random_bytes(6), 'hex'),
  map_x numeric, map_y numeric, map_w numeric, map_h numeric,
  wall text, wall_x numeric, wall_y numeric, wall_w numeric, wall_h numeric,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, household_id),
  foreign key (parent_id, household_id) references public.locations (id, household_id) on delete cascade
);
create index on public.locations (household_id);
create index on public.locations (parent_id);

-- ---------- Items ----------
create table public.items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  name text not null check (btrim(name) <> ''),
  location_id uuid, -- empty means "Unsorted"
  photo_path text,
  thumb_path text,
  category text,
  quantity numeric not null default 1 check (quantity >= 0),
  min_quantity numeric check (min_quantity >= 0),
  tags text[] not null default '{}',
  other_names text[] not null default '{}',
  notes text,
  owner text,
  purchase_date date,
  price numeric check (price >= 0), -- per unit
  warranty_date date,
  expiry_date date,
  disposition text check (disposition in ('keep','donate','sell','trash')),
  is_sample boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  moved_at timestamptz not null default now(),
  unique (id, household_id),
  foreign key (location_id, household_id) references public.locations (id, household_id)
);
create index on public.items (household_id);
create index on public.items (location_id);

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  item_id uuid not null,
  kind text not null check (kind in ('receipt','manual')),
  file_path text not null,
  file_name text not null,
  created_at timestamptz not null default now(),
  foreign key (item_id, household_id) references public.items (id, household_id) on delete cascade
);
create index on public.attachments (item_id);

create table public.item_moves (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  item_id uuid not null,
  from_location_id uuid references public.locations on delete set null,
  to_location_id uuid references public.locations on delete set null,
  from_path text, -- kept as text so history survives renames and deletions
  to_path text not null,
  moved_by uuid,
  moved_at timestamptz not null default now(),
  foreign key (item_id, household_id) references public.items (id, household_id) on delete cascade
);
create index on public.item_moves (item_id);

create table public.loans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  item_id uuid not null,
  borrower text not null,
  out_at timestamptz not null default now(),
  due_date date,
  returned_at timestamptz,
  foreign key (item_id, household_id) references public.items (id, household_id) on delete cascade
);
create unique index one_open_loan_per_item on public.loans (item_id) where returned_at is null;

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households on delete cascade,
  item_id uuid,
  name text not null,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (item_id, household_id) references public.items (id, household_id) on delete cascade
);

-- ---------- Helpers and triggers ----------
create function public.is_member(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.household_members m
                 where m.household_id = hid and m.user_id = auth.uid());
$$;

create function public.location_path(loc uuid) returns text
language sql stable set search_path = '' as $$
  with recursive up as (
    select id, parent_id, name, 0 as depth from public.locations where id = loc
    union all
    select l.id, l.parent_id, l.name, up.depth + 1
    from public.locations l join up on l.id = up.parent_id
  )
  select coalesce(string_agg(name, ' > ' order by depth desc), 'Unsorted') from up;
$$;

-- Rooms have no parent, spots sit in rooms, containers sit in spots.
create function public.check_location() returns trigger
language plpgsql set search_path = '' as $$
declare parent_kind text;
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.kind <> old.kind then
    raise exception 'A location cannot change type';
  end if;
  if new.kind = 'room' then
    if new.parent_id is not null then raise exception 'A room cannot be inside another location'; end if;
    return new;
  end if;
  select kind into parent_kind from public.locations where id = new.parent_id;
  if parent_kind is distinct from (case new.kind when 'spot' then 'room' else 'spot' end) then
    raise exception 'A % cannot be placed there', new.kind;
  end if;
  return new;
end $$;
create trigger check_location before insert or update on public.locations
  for each row execute function public.check_location();

create function public.touch_item() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if new.location_id is distinct from old.location_id then new.moved_at := now(); end if;
  return new;
end $$;
create trigger touch_item before update on public.items
  for each row execute function public.touch_item();

create function public.log_move() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.item_moves (household_id, item_id, to_location_id, to_path, moved_by)
    values (new.household_id, new.id, new.location_id, public.location_path(new.location_id), auth.uid());
  elsif new.location_id is distinct from old.location_id then
    insert into public.item_moves (household_id, item_id, from_location_id, to_location_id, from_path, to_path, moved_by)
    values (new.household_id, new.id, old.location_id, new.location_id,
            public.location_path(old.location_id), public.location_path(new.location_id), auth.uid());
  end if;
  return new;
end $$;
create trigger log_move after insert or update of location_id on public.items
  for each row execute function public.log_move();

-- ---------- Actions the app calls ----------
create function public.household_exists() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.households);
$$;

-- Only the very first person can create the household. Everyone else needs an invite.
create function public.create_household(household_name text, display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare hid uuid; room text; i int := 0;
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  lock table public.households in exclusive mode;
  if exists (select 1 from public.households) then
    raise exception 'A household already exists. Ask its owner for an invite link.';
  end if;
  insert into public.households (name) values (household_name) returning id into hid;
  insert into public.household_members (household_id, user_id, display_name, role)
  values (hid, auth.uid(), display_name, 'owner');
  foreach room in array array['Living Room','Kitchen','Primary Bedroom','Kids'' Bedroom',
                              'Bathroom','Laundry','Closet','Garage'] loop
    insert into public.locations (household_id, kind, name, sort_order) values (hid, 'room', room, i);
    i := i + 1;
  end loop;
  return hid;
end $$;

create function public.create_invite(invite_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare hid uuid; token text;
begin
  select household_id into hid from public.household_members
  where user_id = auth.uid() and role = 'owner';
  if hid is null then raise exception 'Only the household owner can invite people'; end if;
  token := encode(extensions.gen_random_bytes(24), 'hex');
  delete from public.household_invites where household_id = hid and email = lower(btrim(invite_email));
  insert into public.household_invites (household_id, email, token_hash)
  values (hid, lower(btrim(invite_email)), encode(extensions.digest(token, 'sha256'), 'hex'));
  return token;
end $$;

create function public.accept_invite(invite_token text, display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.household_invites;
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  select * into inv from public.household_invites
  where token_hash = encode(extensions.digest(invite_token, 'sha256'), 'hex')
    and accepted_at is null and expires_at > now()
  for update;
  if inv.id is null then raise exception 'This invite link is not valid any more'; end if;
  if inv.email <> lower(coalesce(auth.jwt() ->> 'email', '')) then
    raise exception 'This invite was made for a different email address';
  end if;
  insert into public.household_members (household_id, user_id, display_name)
  values (inv.household_id, auth.uid(), display_name);
  update public.household_invites set accepted_at = now() where id = inv.id;
  return inv.household_id;
end $$;

create function public.reorder_locations(ids uuid[]) returns void
language sql security invoker set search_path = '' as $$
  update public.locations l set sort_order = o.pos
  from unnest(ids) with ordinality as o(id, pos) where l.id = o.id;
$$;

-- Deletes a room, spot or container, first moving any items inside to move_to (empty = Unsorted).
create function public.delete_location(target uuid, move_to uuid default null) returns void
language plpgsql security invoker set search_path = '' as $$
declare subtree uuid[];
begin
  with recursive down as (
    select id from public.locations where id = target
    union all
    select l.id from public.locations l join down on l.parent_id = down.id
  )
  select array_agg(id) into subtree from down;
  if subtree is null then raise exception 'Location not found'; end if;
  if move_to = any(subtree) then raise exception 'Choose a place outside the one you are deleting'; end if;
  update public.items set location_id = move_to where location_id = any(subtree);
  delete from public.locations where id = target;
end $$;

-- ---------- Sample data ----------
create function public.load_sample_data() returns void
language plpgsql security invoker set search_path = '' as $$
declare hid uuid; r record; room_id uuid; spot_id uuid; box_id uuid;
begin
  select household_id into hid from public.household_members where user_id = auth.uid();
  if hid is null then raise exception 'No household'; end if;
  if exists (select 1 from public.items where household_id = hid and is_sample) then return; end if;
  for r in select * from (values
    ('Garage','Shelf B','shelf','Bin 04',4,'Drill bits','Tools',1,'{drill,hardware}','{bit set}'),
    ('Garage','Shelf B','shelf','Bin 04',4,'Cordless drill','Tools',1,'{drill,power}','{driver}'),
    ('Garage','Shelf A','shelf','Bin 01',1,'Christmas lights','Holiday',3,'{xmas,decor}','{fairy lights}'),
    ('Garage','Pegboard','pegboard',null,null,'Hammer','Tools',1,'{}','{}'),
    ('Garage','Floor area','floor',null,null,'Bike pump','Sports',1,'{bicycle}','{inflator}'),
    ('Kitchen','Pantry','cabinet',null,null,'AA batteries','Electronics',8,'{battery}','{}'),
    ('Kitchen','Junk drawer','drawer',null,null,'Scissors','Household',2,'{}','{shears}'),
    ('Closet','Top shelf','shelf','Blue box',null,'Passports','Documents',4,'{travel}','{}'),
    ('Bathroom','Medicine cabinet','cabinet',null,null,'Thermometer','Health',1,'{fever}','{}'),
    ('Laundry','Wall shelf','shelf',null,null,'Extension cord','Electronics',1,'{power}','{cable}'),
    ('Living Room','TV cabinet','cabinet','Game basket',null,'Game controller','Electronics',2,'{games}','{gamepad}')
  ) as v(room, spot, stype, box, bin, item, category, qty, tags, aka)
  loop
    select id into room_id from public.locations where household_id = hid and kind = 'room' and name = r.room limit 1;
    if room_id is null then
      insert into public.locations (household_id, kind, name, is_sample, sort_order)
      values (hid, 'room', r.room, true, 100) returning id into room_id;
    end if;
    select id into spot_id from public.locations where parent_id = room_id and name = r.spot limit 1;
    if spot_id is null then
      insert into public.locations (household_id, parent_id, kind, name, spot_type, is_sample)
      values (hid, room_id, 'spot', r.spot, r.stype, true) returning id into spot_id;
    end if;
    box_id := null;
    if r.box is not null then
      select id into box_id from public.locations where parent_id = spot_id and name = r.box limit 1;
      if box_id is null then
        insert into public.locations (household_id, parent_id, kind, name, bin_number, is_sample)
        values (hid, spot_id, 'container', r.box, r.bin, true) returning id into box_id;
      end if;
    end if;
    insert into public.items (household_id, name, location_id, category, quantity, tags, other_names, is_sample)
    values (hid, r.item, coalesce(box_id, spot_id), r.category, r.qty, r.tags::text[], r.aka::text[], true);
  end loop;
end $$;

-- Removes sample items, then sample places that hold nothing of yours.
create function public.delete_sample_data() returns void
language plpgsql security invoker set search_path = '' as $$
declare k text;
begin
  delete from public.items where is_sample and public.is_member(household_id);
  foreach k in array array['container','spot','room'] loop
    delete from public.locations l
    where l.is_sample and l.kind = k and public.is_member(l.household_id)
      and not exists (select 1 from public.items i where i.location_id = l.id)
      and not exists (select 1 from public.locations c where c.parent_id = l.id);
  end loop;
end $$;

-- ---------- Security: only household members can see or change data ----------
revoke all on all tables in schema public from anon, authenticated;
grant select, insert, update, delete on
  public.locations, public.items, public.attachments, public.loans, public.shopping_items to authenticated;
grant select on public.households, public.household_members, public.household_invites, public.item_moves to authenticated;
grant update (name) on public.households to authenticated;
grant update (display_name) on public.household_members to authenticated;
grant delete on public.household_members, public.household_invites to authenticated;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;
alter table public.locations enable row level security;
alter table public.items enable row level security;
alter table public.attachments enable row level security;
alter table public.item_moves enable row level security;
alter table public.loans enable row level security;
alter table public.shopping_items enable row level security;

create function public.is_owner(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.household_members m
                 where m.household_id = hid and m.user_id = auth.uid() and m.role = 'owner');
$$;

create policy "members read" on public.households for select to authenticated using (public.is_member(id));
create policy "owner renames" on public.households for update to authenticated using (public.is_owner(id));
create policy "members read" on public.household_members for select to authenticated using (public.is_member(household_id));
create policy "rename self" on public.household_members for update to authenticated using (user_id = auth.uid());
create policy "owner removes members" on public.household_members for delete to authenticated
  using (public.is_owner(household_id) and role <> 'owner');
create policy "owner reads invites" on public.household_invites for select to authenticated using (public.is_owner(household_id));
create policy "owner cancels invites" on public.household_invites for delete to authenticated using (public.is_owner(household_id));
create policy "members only" on public.locations for all to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy "members only" on public.items for all to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy "members only" on public.attachments for all to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy "members only" on public.loans for all to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy "members only" on public.shopping_items for all to authenticated
  using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy "members read history" on public.item_moves for select to authenticated using (public.is_member(household_id));

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;

-- ---------- Private photo and receipt storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('files', 'files', false, 10485760, array['image/jpeg','image/png','image/webp','application/pdf']);

create policy "household files" on storage.objects for all to authenticated
  using (bucket_id = 'files' and exists (select 1 from public.household_members m
         where m.user_id = auth.uid() and m.household_id::text = (storage.foldername(name))[1]))
  with check (bucket_id = 'files' and exists (select 1 from public.household_members m
         where m.user_id = auth.uid() and m.household_id::text = (storage.foldername(name))[1]));
