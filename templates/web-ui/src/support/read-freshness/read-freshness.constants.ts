// turystack:file-if notice_in_app
const HALF_MINUTE = 30_000

// Only for notices: they ask again by themselves while the tab is in view.
export const ALERT_READ = {
  refetchInterval: HALF_MINUTE,
  staleTime: HALF_MINUTE,
} as const
