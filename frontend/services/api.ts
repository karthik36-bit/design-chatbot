import axios from "axios";
import type {
  AIChatRequest,
  AIChatResponse,
  ImageGenerationRequest,
  ImageGenerationResponse,
} from "@/types/ai";
import type { AssetItem, Project } from "@/types/project";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
});

apiClient.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const raw = localStorage.getItem("designai_session");
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { accessToken?: string; email?: string };
        if (parsed.accessToken) {
          config.headers.Authorization = `Bearer ${parsed.accessToken}`;
        }
        if (parsed.email) {
          config.headers["X-Demo-User"] = parsed.email;
        }
      } catch {
        // ignore malformed storage
      }
    }
  }
  return config;
});

export const authApi = {
  async login(email: string, password: string) {
    const { data } = await apiClient.post<{
      access_token: string;
      user_id: string;
      email: string;
      mode: "demo" | "supabase";
    }>("/auth/login", { email, password });
    return data;
  },
  async signup(email: string, password: string) {
    const { data } = await apiClient.post<{
      access_token: string;
      user_id: string;
      email: string;
      mode: "demo" | "supabase";
    }>("/auth/signup", { email, password });
    return data;
  },
};

export const projectsApi = {
  async list(search?: string): Promise<Project[]> {
    const { data } = await apiClient.get<{ projects: Project[]; total: number }>(
      "/projects",
      { params: search ? { search } : undefined }
    );
    return data.projects;
  },
  async get(projectId: string): Promise<Project> {
    const { data } = await apiClient.get<Project>(`/projects/${projectId}`);
    return data;
  },
  async create(payload: {
    project_name: string;
    canvas_data?: Record<string, unknown>;
    width?: number;
    height?: number;
    category?: string;
    thumbnail_url?: string | null;
  }): Promise<Project> {
    const { data } = await apiClient.post<Project>("/projects", payload);
    return data;
  },
  async update(
    projectId: string,
    payload: Partial<{
      project_name: string;
      canvas_data: Record<string, unknown>;
      width: number;
      height: number;
      category: string;
      thumbnail_url: string | null;
    }>
  ): Promise<Project> {
    const { data } = await apiClient.put<Project>(`/projects/${projectId}`, payload);
    return data;
  },
  async remove(projectId: string): Promise<void> {
    await apiClient.delete(`/projects/${projectId}`);
  },
};

export const aiApi = {
  async chat(payload: AIChatRequest): Promise<AIChatResponse> {
    const { data } = await apiClient.post<AIChatResponse>("/ai/chat", payload);
    return data;
  },
  async streamChat(
    payload: AIChatRequest,
    onToken: (token: string) => void
  ): Promise<AIChatResponse> {
    let authHeader = "";
    let demoEmail = "";
    if (typeof window !== "undefined") {
      const raw = localStorage.getItem("designai_session");
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as { accessToken?: string; email?: string };
          if (parsed.accessToken) authHeader = `Bearer ${parsed.accessToken}`;
          if (parsed.email) demoEmail = parsed.email;
        } catch {
          // ignore
        }
      }
    }

    const res = await fetch(`${API_BASE_URL}/ai/chat/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authHeader ? { Authorization: authHeader } : {}),
        ...(demoEmail ? { "X-Demo-User": demoEmail } : {}),
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok || !res.body) {
      throw new Error(`AI request failed (${res.status})`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalResponse: AIChatResponse | null = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const dataStr = trimmed.slice(5).trim();
        if (dataStr === "[DONE]") continue;
        try {
          const event = JSON.parse(dataStr) as
            | { type: "token"; content: string }
            | { type: "result"; payload: AIChatResponse };
          if (event.type === "token") {
            onToken(event.content);
          } else if (event.type === "result") {
            finalResponse = event.payload;
          }
        } catch {
          // ignore partial JSON frames
        }
      }
    }

    if (!finalResponse) {
      return this.chat(payload);
    }
    return finalResponse;
  },
  async history(projectId: string) {
    const { data } = await apiClient.get<{
      messages: Array<{ id: string; role: "user" | "assistant"; message: string; created_at: string }>;
    }>(`/ai/history/${projectId}`);
    return data.messages;
  },
};

export const imagesApi = {
  async generate(payload: ImageGenerationRequest): Promise<ImageGenerationResponse> {
    const { data } = await apiClient.post<ImageGenerationResponse>("/images/generate", payload);
    return data;
  },
};

export const uploadsApi = {
  async upload(file: File, projectId?: string): Promise<AssetItem> {
    const form = new FormData();
    form.append("file", file);
    if (projectId) form.append("project_id", projectId);
    const { data } = await apiClient.post<{ asset: AssetItem }>("/uploads", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data.asset;
  },
  async list(): Promise<AssetItem[]> {
    const { data } = await apiClient.get<{ assets: AssetItem[] }>("/uploads");
    return data.assets;
  },
};
