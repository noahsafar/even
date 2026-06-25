/** Convenience access to the sensor domain: source, pods, connection state. */

import { useEffect } from 'react';

import { allPodsConnected, useSensorsStore } from '@/store/sensors';

export function useSensorSource(opts: { autoStart?: boolean } = {}) {
  const source = useSensorsStore((s) => s.source);
  const sim = useSensorsStore((s) => s.sim);
  const pods = useSensorsStore((s) => s.pods);
  const running = useSensorsStore((s) => s.running);
  const connect = useSensorsStore((s) => s.connect);

  useEffect(() => {
    if (opts.autoStart) void connect();
  }, [opts.autoStart, connect]);

  return {
    source,
    sim,
    pods,
    running,
    connect,
    connected: allPodsConnected(pods),
  };
}
