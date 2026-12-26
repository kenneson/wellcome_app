import { API_URL } from '@/shared/config/api';
import { supabase } from '@/shared/lib/supabase';

// Types
export interface GeocodingResult {
    id: string;
    displayName: string;
    name: string;
    lat: number;
    lon: number;
    city: string;
    state: string;
    stateCode: string;
    neighborhood: string;
    postalCode: string;
}

export interface GeocodingSuggestion {
    id: string;
    name: string;
    description: string;
}

class LocationService {
    private apiUrl = API_URL;

    private async authHeaders(): Promise<Record<string, string>> {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) throw new Error('Sessão expirada');
        return { Authorization: `Bearer ${session.access_token}` };
    }

    /**
     * Search addresses through the authenticated geocoding proxy.
     */
    async searchAddresses(query: string, sessionToken: string, proximity?: { latitude: number; longitude: number }): Promise<GeocodingSuggestion[]> {
        if (!query.trim() || query.length < 3) {
            return [];
        }
        const params = new URLSearchParams({ q: query, sessionToken });
        if (proximity) params.set('proximity', `${proximity.longitude},${proximity.latitude}`);
        const response = await fetch(`${this.apiUrl}/locations/suggest?${params.toString()}`, { headers: await this.authHeaders() });
        if (!response.ok) throw new Error('Não foi possível buscar endereços');
        return response.json();
    }

    async retrieveAddress(id: string, sessionToken: string): Promise<GeocodingResult> {
        const params = new URLSearchParams({ sessionToken });
        const response = await fetch(`${this.apiUrl}/locations/retrieve/${encodeURIComponent(id)}?${params.toString()}`, { headers: await this.authHeaders() });
        if (!response.ok) throw new Error('Não foi possível confirmar o endereço');
        const result = await response.json();
        return this.mapResolvedAddress(result);
    }

    async reverseGeocode(latitude: number, longitude: number): Promise<GeocodingResult> {
        const params = new URLSearchParams({ lat: String(latitude), lon: String(longitude) });
        const response = await fetch(`${this.apiUrl}/locations/reverse?${params.toString()}`, { headers: await this.authHeaders() });
        if (!response.ok) throw new Error('Não foi possível identificar sua localização');
        return this.mapResolvedAddress(await response.json());
    }

    private mapResolvedAddress(result: any): GeocodingResult {
        return {
            id: result.id,
            name: result.fullAddress,
            displayName: result.fullAddress,
            lat: Number(result.latitude),
            lon: Number(result.longitude),
            city: result.city ?? '',
            state: result.stateCode || result.state || '',
            stateCode: result.stateCode ?? '',
            neighborhood: result.neighborhood ?? '',
            postalCode: result.postalCode ?? '',
        };
    }
}

export const locationService = new LocationService();
