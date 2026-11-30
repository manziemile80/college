import { User } from '@/lib/icons';
import { cn } from '@/lib/utils';

interface DefaultAvatarProps {
  className?: string;
}

/** Facebook-style placeholder shown when a user has no profile picture. */
export function DefaultAvatar({ className }: DefaultAvatarProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-full bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-300',
        className,
      )}
      aria-label="No profile picture"
    >
      <User className="h-3/5 w-3/5" />
    </span>
  );
}
