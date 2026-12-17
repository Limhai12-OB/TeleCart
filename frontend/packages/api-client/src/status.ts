import { ApiError, type ApiClient, type PlatformStatus } from './client';

export type ServiceState =
  | { state: 'loading' }
  | { state: 'connected'; status: PlatformStatus; correlationId: string }
  | { state: 'unavailable'; error: ApiError };

/** Loads the public platform status; used by every app to prove backend connectivity. */
export async function loadServiceState(client: ApiClient, signal?: AbortSignal): Promise<ServiceState> {
  try {
    const { data, correlationId } = await client.getPlatformStatus(signal ? { signal } : {});
    return { state: 'connected', status: data, correlationId };
  } catch (error) {
    if (error instanceof ApiError) return { state: 'unavailable', error };
    return { state: 'unavailable', error: new ApiError('network', null, 'UNKNOWN', null, String(error)) };
  }
}
