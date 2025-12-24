import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { io, Socket } from 'socket.io-client';
import BACKEND_URL from '../config';

/**
 * WebSocket message payload structure expected from the backend
 */
export interface ConfigUpdateMessage {
  tenantId: string;
  event: 'config_update';
  data: Record<string, any>;
  timestamp: number;
}

/**
 * Hook return type definition
 */
export interface UseConfigReturn {
  /** Current config data */
  config: Record<string, any> | null;
  /** WebSocket connection status */
  isConnected: boolean;
  /** Current connection error if any */
  error: string | null;
  /** Whether the hook is currently loading data */
  isLoading: boolean;
  /** Last update timestamp */
  lastUpdate: number | null;
  /** Manually trigger a reconnect */
  reconnect: () => void;
  /** Manually disconnect the WebSocket */
  disconnect: () => void;
}

/**
 * WebSocket configuration options
 */
export interface UseConfigOptions {
  socketUrl?: string;
  reconnectDelay?: number;
  maxReconnectAttempts?: number;
  autoReconnect?: boolean;
  authToken?: string;
  onConfigUpdate?: (config: Record<string, any>) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (error: Error) => void;
}

/**
 * React Hook for managing real-time configuration updates via WebSocket
 *
 * This hook establishes a WebSocket connection to receive Redis pub/sub config updates
 * filtered by tenantId. It automatically handles connection lifecycle, reconnection,
 * and state management.
 *
 * @param tenantId - The tenant ID to subscribe to config updates for
 * @param options - Optional configuration for the WebSocket connection
 * @returns UseConfigReturn object with config data and connection status
 *
 * @example
 * ```tsx
 * const MyComponent = () => {
 *   const { config, isConnected, error } = useConfig('tenant-123');
 *
 *   if (!isConnected) return <div>Connecting...</div>;
 *   if (error) return <div>Error: {error}</div>;
 *
 *   return <div>Max Users: {config?.maxUsers}</div>;
 * };
 * ```
 */
export const useConfig = (tenantId: string, options: UseConfigOptions = {}): UseConfigReturn => {
  const {
    socketUrl = BACKEND_URL,
    reconnectDelay = 3000,
    maxReconnectAttempts = 10,
    autoReconnect = true,
    authToken,
    onConfigUpdate,
    onConnect,
    onDisconnect,
    onError,
  } = options;

  // State management
  const [config, setConfig] = useState<Record<string, any> | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);

  // Refs for managing connection lifecycle
  const socketRef = useRef<Socket | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);

  // Stable references to avoid unnecessary re-renders
  const callbacksRef = useRef({ onConfigUpdate, onConnect, onDisconnect, onError });
  const optionsRef = useRef({ autoReconnect, maxReconnectAttempts, reconnectDelay });

  // Update refs when options change
  useEffect(() => {
    callbacksRef.current = { onConfigUpdate, onConnect, onDisconnect, onError };
    optionsRef.current = { autoReconnect, maxReconnectAttempts, reconnectDelay };
  }, [
    onConfigUpdate,
    onConnect,
    onDisconnect,
    onError,
    autoReconnect,
    maxReconnectAttempts,
    reconnectDelay,
  ]);

  /**
   * Parse, validate, and filter incoming WebSocket messages
   */
  const handleMessage = useCallback(
    (message: any) => {
      if (!isMountedRef.current) return;

      try {
        const parsed = typeof message === 'string' ? JSON.parse(message) : message;

        if (parsed?.tenantId === tenantId && parsed?.event === 'config_update' && parsed?.data) {
          setConfig(parsed.data);
          setLastUpdate(parsed.timestamp);
          callbacksRef.current.onConfigUpdate?.(parsed.data);
        }
      } catch (err) {
        console.error('Error handling config message:', err);
      }
    },
    [tenantId]
  );

  /**
   * Initialize the WebSocket connection
   */
  const initializeSocket = useCallback(() => {
    if (socketRef.current?.connected) {
      socketRef.current.disconnect();
    }

    if (!isMountedRef.current) return;

    try {
      console.log(`🔌 Initializing WebSocket for tenant: ${tenantId}`);

      const socket = io(socketUrl, {
        transports: ['websocket', 'polling'],
        reconnection: false,
        query: { tenantId },
        auth: authToken ? { token: authToken } : undefined,
      });

      // Set up event listeners
      socket.on('connect', () => {
        if (!isMountedRef.current) return;
        console.log(`🔌 WebSocket connected for tenant: ${tenantId}`);
        setIsConnected(true);
        setIsLoading(false);
        setError(null);
        reconnectAttemptsRef.current = 0;
        callbacksRef.current.onConnect?.();
      });

      socket.on('disconnect', (reason: any) => {
        if (!isMountedRef.current) return;
        console.log(`🔌 WebSocket disconnected for tenant ${tenantId}:`, reason);
        setIsConnected(false);

        const {
          autoReconnect: shouldReconnect,
          maxReconnectAttempts: maxAttempts,
          reconnectDelay: delay,
        } = optionsRef.current;

        if (shouldReconnect && reason !== 'io client disconnect') {
          if (reconnectAttemptsRef.current >= maxAttempts) {
            console.error(
              `❌ Max reconnection attempts (${maxAttempts}) reached for tenant ${tenantId}`
            );
            setError('Max reconnection attempts reached');
            return;
          }

          const backoffDelay = delay * (reconnectAttemptsRef.current + 1);
          console.log(`🔄 Scheduling reconnection for tenant ${tenantId} in ${backoffDelay}ms`);

          reconnectTimeoutRef.current = setTimeout(() => {
            if (isMountedRef.current) {
              reconnectAttemptsRef.current += 1;
              initializeSocket();
            }
          }, backoffDelay);
        }

        callbacksRef.current.onDisconnect?.();
      });

      socket.on('connect_error', (err: Error) => {
        if (!isMountedRef.current) return;
        console.error(`❌ WebSocket connection error for tenant ${tenantId}:`, err);
        setError(err.message);
        callbacksRef.current.onError?.(err);
      });

      socket.on('error', (err: Error) => {
        if (!isMountedRef.current) return;
        console.error(`❌ WebSocket error for tenant ${tenantId}:`, err);
        setError(err.message);
        callbacksRef.current.onError?.(err);
      });

      socket.on('config_update', handleMessage);

      socketRef.current = socket;
    } catch (err) {
      console.error('Failed to initialize WebSocket:', err);
      if (isMountedRef.current) {
        const error = err instanceof Error ? err : new Error('Unknown error');
        setError(error.message);
        callbacksRef.current.onError?.(error);
      }
    }
  }, [socketUrl, tenantId, authToken, handleMessage]);

  /**
   * Manually trigger a reconnection
   */
  const reconnect = useCallback(() => {
    if (!isMountedRef.current) return;

    console.log(`🔄 Manual reconnection triggered for tenant: ${tenantId}`);
    reconnectAttemptsRef.current = 0;
    initializeSocket();
  }, [tenantId, initializeSocket]);

  /**
   * Manually disconnect the WebSocket
   */
  const disconnect = useCallback(() => {
    if (socketRef.current) {
      console.log(`🔌 Manual disconnect for tenant: ${tenantId}`);
      socketRef.current.disconnect();
    }
  }, [tenantId]);

  /**
   * Initialize WebSocket on mount and tenantId changes
   */
  useEffect(() => {
    initializeSocket();

    return () => {
      isMountedRef.current = false;

      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }

      if (socketRef.current) {
        console.log(`🔌 Cleaning up WebSocket for tenant: ${tenantId}`);
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [initializeSocket, tenantId]);

  // Memoized return value to prevent unnecessary re-renders
  return useMemo(
    () => ({
      config,
      isConnected,
      error,
      isLoading,
      lastUpdate,
      reconnect,
      disconnect,
    }),
    [config, isConnected, error, isLoading, lastUpdate, reconnect, disconnect]
  );
};

export default useConfig;
