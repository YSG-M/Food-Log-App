import { useEffect, useState } from 'react';
import { ApiError } from '../lib/api';

export function useRead<T>(read: () => Promise<T>, delay = 0) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ read: typeof read; version: number; data?: T; error?: string }>();

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        const data = await read();
        if (active) setResult({ read, version, data });
      } catch (error) {
        if (active) setResult({ read, version, error: errorMessage(error) });
      }
    };
    const timer = delay ? window.setTimeout(() => void run(), delay) : undefined;
    if (!delay) void run();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [read, delay, version]);

  return {
    data: result?.read === read && result.version === version ? result.data : undefined,
    error: result?.read === read && result.version === version ? result.error : undefined,
    reload: () => setVersion((previous) => previous + 1),
  };
}

export function errorMessage(error: unknown, fallback = '出错了，请重试') {
  return error instanceof ApiError && error.message ? error.message : fallback;
}
