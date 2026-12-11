import { useStore } from '../lib/store.js';
import { toast } from '../services/toast.js';

export default function Toast() {
  const { text } = useStore(toast);
  return (
    <div className="toast" role="status" hidden={!text}>
      {text}
    </div>
  );
}
