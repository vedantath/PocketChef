import React, { createContext, useCallback, useContext, useState } from 'react';
import { Portal, Snackbar } from 'react-native-paper';

const ToastContext = createContext<(message: string) => void>(() => {});

/** One snackbar for the whole app. Alert.alert does nothing on web. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  // The message outlives `visible` so the bar is not blank while it fades out.
  const [message, setMessage] = useState('');
  const [visible, setVisible] = useState(false);
  // A new key restarts the dismiss timer for each message.
  const [count, setCount] = useState(0);
  const show = useCallback((next: string) => {
    setCount((n) => n + 1);
    setMessage(next);
    setVisible(true);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <Portal>
        <Snackbar key={count} visible={visible} onDismiss={() => setVisible(false)} duration={3000}>
          {message}
        </Snackbar>
      </Portal>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
