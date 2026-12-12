import React, { createContext, useContext, useState } from 'react';

const ModeContext = createContext(null);

export function ModeProvider({ children }) {
  const [mode, setMode] = useState(() => localStorage.getItem('greenmind_mode') || 'hardware');

  function switchMode(nextMode) {
    setMode(nextMode);
    localStorage.setItem('greenmind_mode', nextMode);
  }

  return (
    <ModeContext.Provider value={{ mode, isDemo: mode === 'demo', switchMode }}>
      {children}
    </ModeContext.Provider>
  );
}

export function useMode() {
  const ctx = useContext(ModeContext);
  if (!ctx) throw new Error('useMode must be used inside ModeProvider');
  return ctx;
}
