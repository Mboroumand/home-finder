export type Kind = "room" | "spot" | "container";
export const SPOT_TYPES = ["shelf", "cabinet", "drawer", "pegboard", "floor", "other"] as const;

export type Location = {
  id: string;
  household_id: string;
  parent_id: string | null;
  kind: Kind;
  name: string;
  sort_order: number;
  spot_type: (typeof SPOT_TYPES)[number] | null;
  bin_number: number | null;
  qr_code: string;
  is_sample: boolean;
  // Position on the floor plan, in grid squares.
  map_x: number | null;
  map_y: number | null;
  map_w: number | null;
  map_h: number | null;
  // Position in the wall view.
  wall: Wall | null;
  wall_x: number | null;
  wall_y: number | null;
  wall_w: number | null;
  wall_h: number | null;
};

export const WALLS = ["back", "left", "right", "front"] as const;
export type Wall = (typeof WALLS)[number];

export type Item = {
  id: string;
  household_id: string;
  name: string;
  location_id: string | null;
  photo_path: string | null;
  thumb_path: string | null;
  category: string | null;
  quantity: number;
  min_quantity: number | null;
  tags: string[];
  other_names: string[];
  notes: string | null;
  owner: string | null;
  purchase_date: string | null;
  price: number | null;
  warranty_date: string | null;
  expiry_date: string | null;
  disposition: Disposition | null;
  is_sample: boolean;
  created_at: string;
  moved_at: string;
};

export type Household = { id: string; name: string };
export type Member = { user_id: string; display_name: string; role: "owner" | "member" };
export type Attachment = { id: string; kind: "receipt" | "manual"; file_path: string; file_name: string };
export type Move = { id: string; from_path: string | null; to_path: string; moved_by: string | null; moved_at: string };

export const DISPOSITIONS = ["keep", "donate", "sell", "trash"] as const;
export type Disposition = (typeof DISPOSITIONS)[number];
export type Loan = { id: string; item_id: string; borrower: string; out_at: string; due_date: string | null };
export type ShoppingItem = { id: string; item_id: string | null; name: string; done: boolean; created_at: string };
