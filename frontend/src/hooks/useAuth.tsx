"use client";

import { useEffect, useState, createContext, useContext } from 'react';

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthWarning() {
  const [showWarning, setShowWarning] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowWarning(true);
      setIsChecking(false);
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  if (isChecking) {
    return (
      <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-6">
        <div className="flex">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M8.257 3.322l-.789-1.366A9.75 9.75 0 0118 12h-2a7.5 7.5 0 00-7.743-7.675zM12 10a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm-4.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm8.25-1.75a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="ml-3">
            <p className="text-sm text-yellow-700">
              ⚠️ <strong>Advertencia:</strong> El panel administrativo no está protegido con JWT/roles.
              <br />
              TODO(auth): proteger con JWT y roles antes de exponerlo públicamente.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!showWarning) {
    return null;
  }

  return (
    <div className="bg-red-50 border-l-4 border-red-400 p-4 mb-6">
      <div className="flex">
        <div className="flex-shrink-0">
          <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
          </svg>
        </div>
        <div className="ml-3">
          <p className="text-sm text-red-700">
            🚨 <strong>CRÍTICO:</strong> El panel administrativo está DESPROTEGIDO.
            <br />
            El panel administrativo no debe exponerse públicamente hasta resolver la protección con JWT y roles.
          </p>
        </div>
      </div>
    </div>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 1000);

    return () => clearTimeout(timer);
  }, []);

  const value = { isAuthenticated, isLoading };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}