import { Producto, CreateCatalogDto, UpdateCatalogDto, SetProductVisibilityDto, CreateTalleProductoDto, UpdateTalleProductoDto, Pedido, FilterOrdersDto, UpdateOrderStatusDto, TalleProducto } from '@/types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export class ApiService {
  private async request<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;
    const defaultOptions: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
      },
    };

    const response = await fetch(url, { ...defaultOptions, ...options });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(error || `HTTP ${response.status}`);
    }

    return response.json();
  }

  // Catálogo público
  async getProductos(): Promise<Producto[]> {
    return this.request<Producto[]>('/catalog');
  }

  async getProducto(id: string): Promise<Producto> {
    return this.request<Producto>(`/catalog/${id}`);
  }

  // Administración de productos (protegida)
  async getProductosAdmin(): Promise<Producto[]> {
    return this.request<Producto[]>('/catalog/admin');
  }

  async createProducto(dto: CreateCatalogDto): Promise<Producto> {
    return this.request<Producto>('/catalog', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  }

  async updateProducto(id: string, dto: UpdateCatalogDto): Promise<Producto> {
    return this.request<Producto>(`/catalog/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    });
  }

  async setProductoVisibility(id: string, dto: SetProductVisibilityDto): Promise<Producto> {
    return this.request<Producto>(`/catalog/${id}/visibility`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    });
  }

  async createTalle(productId: string, dto: CreateTalleProductoDto): Promise<TalleProducto> {
    return this.request<TalleProducto>(`/catalog/${productId}/talles`, {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  }

  async updateTalle(productId: string, sizeId: string, dto: UpdateTalleProductoDto): Promise<TalleProducto> {
    return this.request<TalleProducto>(`/catalog/${productId}/talles/${sizeId}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    });
  }

  async deleteTalle(productId: string, sizeId: string): Promise<TalleProducto> {
    return this.request<TalleProducto>(`/catalog/${productId}/talles/${sizeId}`, {
      method: 'DELETE',
    });
  }

  async hideProducto(id: string): Promise<Producto> {
    return this.request<Producto>(`/catalog/${id}`, {
      method: 'DELETE',
    });
  }

  // Administración de pedidos (protegida)
  async getPedidos(filters?: FilterOrdersDto): Promise<Pedido[]> {
    const queryParams = filters?.estado ? `?estado=${filters.estado}` : '';
    return this.request<Pedido[]>(`/orders${queryParams}`);
  }

  async getPedido(id: string): Promise<Pedido> {
    return this.request<Pedido>(`/orders/${id}`);
  }

  async updatePedidoStatus(id: string, dto: UpdateOrderStatusDto): Promise<Pedido> {
    return this.request<Pedido>(`/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    });
  }
}

export const apiService = new ApiService();