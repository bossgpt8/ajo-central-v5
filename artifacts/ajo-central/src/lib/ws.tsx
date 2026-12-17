import { createContext, useContext, useMemo } from 'react';
import { getGetAjoWorkspaceQueryKey, useGetAjoWorkspace, type AjoWorkspace } from '@workspace/api-client-react';

export function useWorkspaceQuery() {
  return useGetAjoWorkspace({
    query: {
      queryKey: getGetAjoWorkspaceQueryKey(),
      refetchOnMount: 'always',
      refetchOnWindowFocus: true,
      staleTime: 15_000,
      refetchInterval: 45_000,
      retry: (count, error) => {
        const status = (error as { status?: number } | null)?.status;
        if (status === 401 || status === 403) return false;
        return count < 2;
      },
    },
  });
}

export const WsContext = createContext<AjoWorkspace | null>(null);

export function useWs(): AjoWorkspace {
  const ws = useContext(WsContext);
  if (!ws) throw new Error('Workspace is not loaded');
  return ws;
}

export function useLookups() {
  const ws = useWs();
  return useMemo(() => {
    const groups = new Map(ws.groups.map((g) => [g.id, g]));
    const members = new Map(ws.members.map((m) => [m.id, m]));
    return {
      group: (id: string) => groups.get(id),
      member: (id: string) => members.get(id),
      groupName: (id: string) => groups.get(id)?.name ?? 'Unknown group',
      memberName: (id: string) => members.get(id)?.name ?? (id ? 'Unknown member' : ''),
      activeCycle: (groupId: string) => ws.cycles.filter((c) => c.groupId === groupId && c.status === 'active').sort((a, b) => b.number - a.number)[0],
    };
  }, [ws]);
}
