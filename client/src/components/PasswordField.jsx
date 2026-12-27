import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

// A password input with an eye button that shows or hides what was typed.
export default function PasswordField({ className = '', style, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="pw-field">
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        className={`${className} pw-input`.trim()}
        style={style}
      />
      <button
        type="button"
        className="pw-toggle"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        tabIndex={0}
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}
