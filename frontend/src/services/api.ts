import type {
  Arrepentimiento,
  AuthResponse,
  AuthUser,
  CreateCatalogDto,
  CreateCheckoutDto,
  CreateDisenioDto,
  CreateTalleProductoDto,
  DisenioPersonalizado,
  FilterOrdersDto,
  LoginDto,
  PaymentSyncResponse,
  Pedido,
  PedidoAdmin,
  PrecioPersonalizado,
  PreferenceResponse,
  Producto,
  RegisterDto,
  SetProductVisibilityDto,
  TalleProducto,
  UpdateCatalogDto,
  UpdateOrderStatusDto,
  UpdateTalleProductoDto,
  UploadResponse,
} from "@/types";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001").replace(/\/+$/, "");
const TOKEN_KEY = "onlywear_token";

export function getDesignImageUrl(upload: UploadResponse): string {
  return upload.provider === "local"
    ? new URL(upload.url, API_BASE_URL).pathname
    : upload.url;
}

export function getPublicImageUrl(imageUrl: string): string {
  return imageUrl.startsWith("/uploads/")
    ? `${API_BASE_URL}${imageUrl}`
    : imageUrl;
}

export class ApiError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
}

export function isAuthenticated(): boolean {
  return Boolean(getToken());
}

function errorMessage(status: number, payload: unknown): string {
  if (payload && typeof payload === "object") {
    const record = payload as { message?: unknown; error?: unknown };
    if (Array.isArray(record.message)) return Array.from(new Set(record.message)).join(". ");
    if (typeof record.message === "string") return record.message;
    if (typeof record.error === "string") return record.error;
  }
  if (typeof payload === "string" && payload.trim()) return payload;
  return `HTTP ${status}`;
}

export class ApiService {
  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers = new Headers(options.headers);
    const isFormData =
      typeof FormData !== "undefined" && options.body instanceof FormData;
    if (options.body && !isFormData && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    const token = getToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    const text = await response.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    }

    if (!response.ok) {
      throw new ApiError(errorMessage(response.status, payload), response.status, payload);
    }

    return payload as T;
  }

  // Autenticación
  async login(dto: LoginDto): Promise<AuthResponse> {
    const result = await this.request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(dto),
    });
    setToken(result.access_token);
    return result;
  }

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const result = await this.request<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(dto),
    });
    setToken(result.access_token);
    return result;
  }

  async verificarCuenta(token: string): Promise<void> {
    await this.request("/auth/verificar", { method: "POST", body: JSON.stringify({ token }) });
  }

  async reenviarVerificacion(): Promise<{ enviado: boolean }> {
    return this.request("/auth/verificar/reenviar", { method: "POST" });
  }

  async recuperarCuenta(email: string): Promise<void> {
    await this.request("/auth/recuperar", { method: "POST", body: JSON.stringify({ email }) });
  }

  async restablecerPassword(token: string, password: string): Promise<AuthResponse> {
    const result = await this.request<AuthResponse>("/auth/restablecer", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    });
    setToken(result.access_token);
    return result;
  }

  // Arrepentimiento: la solicitud es pública; la gestión, del administrador.
  async crearArrepentimiento(dto: { email: string; numeroPedido: string; comentario: string }): Promise<{ codigo: string }> {
    return this.request("/arrepentimientos", { method: "POST", body: JSON.stringify(dto) });
  }

  async getArrepentimientos(): Promise<Arrepentimiento[]> {
    return this.request<Arrepentimiento[]>("/arrepentimientos");
  }

  async resolverArrepentimiento(id: string): Promise<void> {
    await this.request(`/arrepentimientos/${id}/resolver`, { method: "POST" });
  }

  // Datos frescos del usuario autenticado, incluido su rol actual
  async me(): Promise<AuthUser> {
    return this.request<AuthUser>("/auth/me");
  }

  // Catálogo público
  async getProductos(): Promise<Producto[]> {
    return this.request<Producto[]>("/catalog");
  }

  async getProducto(id: string): Promise<Producto> {
    return this.request<Producto>(`/catalog/${id}`);
  }

  // Administración de productos (protegida)
  async getProductosAdmin(): Promise<Producto[]> {
    return this.request<Producto[]>("/catalog/admin");
  }

  async sugerirDescripcion(nombre: string, notas: string, signal: AbortSignal): Promise<{ descripcion: string }> {
    return this.request("/catalog/admin/sugerir-descripcion", {
      method: "POST",
      body: JSON.stringify({ nombre, notas }),
      signal,
    });
  }

  async createProducto(dto: CreateCatalogDto): Promise<Producto> {
    return this.request<Producto>("/catalog", {
      method: "POST",
      body: JSON.stringify(dto),
    });
  }

  async updateProducto(id: string, dto: UpdateCatalogDto): Promise<Producto> {
    return this.request<Producto>(`/catalog/${id}`, {
      method: "PATCH",
      body: JSON.stringify(dto),
    });
  }

  async setProductoVisibility(id: string, dto: SetProductVisibilityDto): Promise<Producto> {
    return this.request<Producto>(`/catalog/${id}/visibility`, {
      method: "PATCH",
      body: JSON.stringify(dto),
    });
  }

  async createTalle(productId: string, dto: CreateTalleProductoDto): Promise<TalleProducto> {
    return this.request<TalleProducto>(`/catalog/${productId}/talles`, {
      method: "POST",
      body: JSON.stringify(dto),
    });
  }

  async updateTalle(
    productId: string,
    sizeId: string,
    dto: UpdateTalleProductoDto,
  ): Promise<TalleProducto> {
    return this.request<TalleProducto>(`/catalog/${productId}/talles/${sizeId}`, {
      method: "PATCH",
      body: JSON.stringify(dto),
    });
  }

  async deleteTalle(productId: string, sizeId: string): Promise<TalleProducto> {
    return this.request<TalleProducto>(`/catalog/${productId}/talles/${sizeId}`, {
      method: "DELETE",
    });
  }

  async hideProducto(id: string): Promise<Producto> {
    return this.request<Producto>(`/catalog/${id}`, {
      method: "DELETE",
    });
  }

  // Personalizador: precios públicos y edición solo administrador
  async getPreciosPersonalizador(): Promise<PrecioPersonalizado[]> {
    return this.request<PrecioPersonalizado[]>("/personalizador/precios");
  }

  async updatePrecioPersonalizado(
    precio: number,
  ): Promise<{ precio: string | number }> {
    return this.request<{ precio: string | number }>("/personalizador/precio", {
      method: "PATCH",
      body: JSON.stringify({ precio }),
    });
  }

  // Sube la imagen del diseño (multipart) y devuelve la URL pública
  async uploadImagen(file: File): Promise<UploadResponse> {
    const form = new FormData();
    form.append("file", file);
    return this.request<UploadResponse>("/uploads", {
      method: "POST",
      body: form,
    });
  }

  // Diseño personalizado con precio calculado por el servidor (requiere JWT)
  async createDisenio(dto: CreateDisenioDto): Promise<DisenioPersonalizado> {
    return this.request<DisenioPersonalizado>("/disenios", {
      method: "POST",
      body: JSON.stringify(dto),
    });
  }

  async getDisenio(id: string): Promise<DisenioPersonalizado> {
    return this.request<DisenioPersonalizado>(`/disenios/${id}`);
  }

  // Checkout (requiere JWT)
  async createCheckout(dto: CreateCheckoutDto): Promise<Pedido> {
    return this.request<Pedido>("/checkout", {
      method: "POST",
      body: JSON.stringify(dto),
    });
  }

  // Mercado Pago: devuelve el init_point de Checkout Pro (requiere JWT)
  async createPreference(pedidoId: string): Promise<PreferenceResponse> {
    return this.request<PreferenceResponse>("/payments/preference", {
      method: "POST",
      body: JSON.stringify({ pedidoId }),
    });
  }

  // Sincroniza el pago al volver de Mercado Pago (requiere JWT)
  async syncPayment(paymentId: string): Promise<PaymentSyncResponse> {
    return this.request<PaymentSyncResponse>(
      `/payments/sync?paymentId=${encodeURIComponent(paymentId)}`,
    );
  }

  // Pedidos del usuario autenticado (HU7)
  async getMisPedidos(): Promise<Pedido[]> {
    return this.request<Pedido[]>("/orders/mine");
  }

  // Administración de pedidos (protegida)
  async getPedidos(filters?: FilterOrdersDto): Promise<PedidoAdmin[]> {
    const queryParams = filters?.estado ? `?estado=${filters.estado}` : "";
    return this.request<PedidoAdmin[]>(`/orders${queryParams}`);
  }

  async getPedido(id: string): Promise<Pedido> {
    return this.request<Pedido>(`/orders/${id}`);
  }

  async updatePedidoStatus(id: string, dto: UpdateOrderStatusDto): Promise<Pedido> {
    return this.request<Pedido>(`/orders/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify(dto),
    });
  }

  async reenviarMailPedido(id: string): Promise<Pedido> {
    return this.request<Pedido>(`/orders/${id}/mail`, { method: "POST" });
  }

  async resolverRevisionPago(id: string): Promise<Pedido> {
    return this.request<Pedido>(`/orders/${id}/revision-resuelta`, { method: "POST" });
  }

  // Cancelación por el dueño o un administrador; devuelve el stock al catálogo
  async cancelarPedido(id: string): Promise<Pedido> {
    return this.request<Pedido>(`/orders/${id}/cancel`, {
      method: "POST",
    });
  }
}

export const apiService = new ApiService();
