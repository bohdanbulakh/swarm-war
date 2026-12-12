import { useStore } from '../lib/store';
import { toast } from '../services/toast';

export default function Toast() {
  const { text } = useStore(toast);
  return (
    <div
      className="fixed bottom-[max(24px,env(safe-area-inset-bottom))] left-1/2 z-9 max-w-[calc(100vw-28px)] -translate-x-1/2 rounded-[14px] bg-[#3a2a14] px-[18px] py-3 font-semibold text-card shadow-[0_8px_24px_rgba(0,0,0,.35)]"
      role="status"
      hidden={!text}
    >
      {text}
    </div>
  );
}
