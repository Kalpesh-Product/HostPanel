import { useCallback } from 'react';
import useWorkspacePreferences from './useWorkspacePreferences';
import { formatWorkspaceDate } from '../utils/dateFormat';

// Returns a date formatter that uses the workspace date format from Unit
// Settings. All tables should use this so dates look the same everywhere.
export default function useWorkspaceDateFormat() {
  const { dateFormat, timezone } = useWorkspacePreferences();
  return useCallback(
    (value: string | Date | null | undefined, fallback = ''): string => {
      if (!value) return fallback;
      return formatWorkspaceDate(value, dateFormat, timezone) || fallback;
    },
    [dateFormat, timezone],
  );
}
