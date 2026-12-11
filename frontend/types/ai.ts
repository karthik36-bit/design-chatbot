import type { CanvasContextPayload } from "./design";

export type AllowedActionType =
  | "add_text"
  | "add_shape"
  | "add_image"
  | "set_background"
  | "update_text"
  | "update_color"
  | "update_position"
  | "update_size"
  | "delete_element"
  | "duplicate_element"
  | "align_elements"
  | "suggest_layout";

export interface DesignAction {
  action: AllowedActionType;
  target_id?: string | null;
  params: Record<string, unknown>;
  description: string;
  requires_confirmation: boolean;
}

export interface ChatHistoryInput {
  role: "user" | "assistant";
  content: string;
}

export interface AIChatRequest {
  project_id?: string | null;
  prompt: string;
  canvas_context: CanvasContextPayload;
  history: ChatHistoryInput[];
  stream?: boolean;
}

export interface AIChatResponse {
  message: string;
  actions: DesignAction[];
  suggestions: string[];
  provider: string;
  requires_confirmation: boolean;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  actions?: DesignAction[];
  suggestions?: string[];
  provider?: string;
  pendingConfirmation?: boolean;
  applied?: boolean;
  error?: boolean;
  createdAt: string;
}

export interface ImageGenerationRequest {
  prompt: string;
  style: "photorealistic" | "illustration" | "minimal" | "3d-render" | "abstract";
  aspect_ratio: "1:1" | "16:9" | "9:16" | "4:5";
  kind: "asset" | "background";
  project_id?: string | null;
}

export interface ImageGenerationResponse {
  image_url: string;
  prompt: string;
  provider: string;
  width: number;
  height: number;
  kind: string;
}
