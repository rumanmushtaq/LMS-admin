import { HTTP_CLIENT as api } from '../utils/axiosClient';

/**
 * The admin's on/off switches for optional class emails. Every switch is off
 * until an admin turns it on; the backend skips any email whose switch is off.
 */
export interface EmailSettings {
  classApprovedTutor: boolean;
  classApprovedStudent: boolean;
  reminder30Tutor: boolean;
  reminder30Student: boolean;
  reminder5Student: boolean;
}

export type EmailSettingKey = keyof EmailSettings;

export const getEmailSettings = async (): Promise<EmailSettings> => {
  const response = await api.get('/api/v1/admin/email-settings');
  return response.data?.data ?? response.data;
};

export const updateEmailSettings = async (
  patch: Partial<EmailSettings>,
): Promise<EmailSettings> => {
  const response = await api.patch('/api/v1/admin/email-settings', patch);
  return response.data?.data ?? response.data;
};
