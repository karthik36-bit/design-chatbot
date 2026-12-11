export type CanvasPreset = {
  id: string;
  label: string;
  category: string;
  width: number;
  height: number;
  description: string;
};

export interface CanvasElementSummary {
  id: string;
  type: string;
  name?: string;
  text?: string;
  left: number;
  top: number;
  width: number;
  height: number;
  fill?: string;
  stroke?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string;
  opacity?: number;
  angle?: number;
  role?: string;
}

export interface CanvasContextPayload {
  width: number;
  height: number;
  background_color: string;
  object_count: number;
  elements: CanvasElementSummary[];
  selected_element_ids: string[];
  selected_element?: CanvasElementSummary | null;
}

export interface LayerItem {
  id: string;
  name: string;
  type: string;
  visible: boolean;
  locked: boolean;
  textPreview?: string;
  fill?: string;
}

export interface SelectedElementProps {
  id: string;
  type: string;
  name: string;
  left: number;
  top: number;
  width: number;
  height: number;
  angle: number;
  opacity: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  textAlign?: string;
}

export interface DesignTemplate {
  id: string;
  title: string;
  category: string;
  width: number;
  height: number;
  accent: string;
  description: string;
  canvasData: Record<string, unknown>;
}
