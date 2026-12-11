export interface Project {
  id: string;
  user_id: string;
  project_name: string;
  canvas_data: Record<string, unknown>;
  thumbnail_url?: string | null;
  width: number;
  height: number;
  category: string;
  created_at: string;
  updated_at: string;
}

export interface AssetItem {
  id: string;
  user_id: string;
  project_id?: string | null;
  asset_url: string;
  asset_type: string;
  filename?: string;
  created_at: string;
}

export interface UserSession {
  userId: string;
  email: string;
  accessToken: string;
  mode: "demo" | "supabase";
}
