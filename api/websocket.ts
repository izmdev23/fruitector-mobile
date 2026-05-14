import * as SecureStore from 'expo-secure-store';
import { getApiBaseUrl } from './client';

export class DetectionWebSocket {
  private ws: WebSocket | null = null;
  private endpoint: string;
  private onMessageCallback?: (data: any) => void;

  constructor(endpoint: string, private sessionId: string) {
    this.endpoint = endpoint;
  }

  async connect() {
    const API_BASE_URL = await getApiBaseUrl();
    const WS_BASE_URL = API_BASE_URL.replace(/^http/, 'ws');
    const token = await SecureStore.getItemAsync('access_token');
    const fullUrl = `${WS_BASE_URL}${this.endpoint}?session_id=${this.sessionId}&token=${token}`;
    
    this.ws = new WebSocket(fullUrl);

    this.ws.onmessage = (event) => {
      if (this.onMessageCallback) {
        try {
          const parsed = JSON.parse(event.data);
          this.onMessageCallback(parsed);
        } catch (e) {
          console.error("WebSocket message parse error", e);
        }
      }
    };

    this.ws.onerror = (e) => {
      console.error("WebSocket Error", e);
    };

    this.ws.onclose = () => {
      console.log("WebSocket connection closed");
    };
  }

  onMessage(callback: (data: any) => void) {
    this.onMessageCallback = callback;
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
