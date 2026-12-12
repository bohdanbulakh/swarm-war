import { useStore } from '../lib/store';
import { toast } from '../services/toast';

export default function Toast() {
  const { text } = useStore(toast);
  return (
    <div className="toast" role="status" hidden={!text}>
      {text}
    </div>
  );
}
