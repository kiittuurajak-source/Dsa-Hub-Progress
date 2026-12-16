'use client';
// A true/false preference remembered on this device (localStorage). SSR-safe: starts at `dflt`, then reads the saved value.
import { useCallback, useEffect, useState } from 'react';
export function useFlag(key: string, dflt: boolean | (() => boolean)): [boolean, (v?: boolean) => void] {
  const [on, setOn] = useState<boolean>(typeof dflt === 'function' ? false : dflt);
  useEffect(() => {
    try { const s = localStorage.getItem(key); setOn(s === null ? (typeof dflt === 'function' ? dflt() : dflt) : s === '1'); } catch { /* blocked storage */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback((v?: boolean) => setOn((cur) => { const n = v === undefined ? !cur : v; try { localStorage.setItem(key, n ? '1' : '0'); } catch { /* ignore */ } return n; }), [key]);
  return [on, set];
}
