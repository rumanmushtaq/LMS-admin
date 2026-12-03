import { HTTP_CLIENT as api } from '../utils/axiosClient';

/** One video service the class room can run on, with this month's usage. */
export interface VideoProviderRow {
  key: string;
  label: string;
  enabled: boolean;
  order: number;
  /** Free participant-minutes a month; null = no limit. */
  monthlyLimitMinutes: number | null;
  maxParticipants: number;
  maxConcurrentParticipants: number | null;
  /** Its keys are in the backend's .env. */
  configured: boolean;
  usedMinutes: number;
  reservedMinutes: number;
  activeParticipants: number;
  percentUsed: number | null;
}

export interface VideoProvidersResponse {
  safetyPercent: number;
  providers: VideoProviderRow[];
}

export type VideoProviderPatch = Partial<{
  enabled: boolean;
  order: number;
  /** -1 = no limit */
  monthlyLimitMinutes: number;
  maxParticipants: number;
  /** -1 = no cap */
  maxConcurrentParticipants: number;
}>;

export const getVideoProviders = async (): Promise<VideoProvidersResponse> => {
  const response = await api.get('/api/v1/admin/video-providers');
  return response.data?.data ?? response.data;
};

export const updateVideoProvider = async (
  key: string,
  patch: VideoProviderPatch,
): Promise<VideoProviderRow> => {
  const response = await api.patch(`/api/v1/admin/video-providers/${key}`, patch);
  return response.data?.data ?? response.data;
};
