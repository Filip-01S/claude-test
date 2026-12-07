// Shared household: membership and shared spending (migration 014).
import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import type { HouseholdEntry } from './householdBalances';

export interface Household {
  id: string;
  name: string;
  created_at: string;
}
export interface Member {
  user_id: string;
  household_id: string;
  name: string;
  role: 'owner' | 'member';
  joined_at: string;
}
export interface Invite {
  code: string;
  expires_at: string;
}

const missing = (e: { code?: string; message?: string } | null) => !!e && (e.code === 'PGRST205' || e.code === '42P01' || /does not exist|schema cache/i.test(e.message ?? ''));

export function useHousehold() {
  const [available, setAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [household, setHousehold] = useState<Household | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [entries, setEntries] = useState<HouseholdEntry[]>([]);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const h = await supabase.from('households').select('*').maybeSingle();
    if (missing(h.error)) {
      setAvailable(false);
      setLoading(false);
      return;
    }
    if (h.error) {
      setError(h.error.message);
      setLoading(false);
      return;
    }
    setHousehold((h.data as Household) ?? null);
    if (h.data) {
      const [m, e, i] = await Promise.all([
        supabase.from('household_members').select('*').order('joined_at'),
        supabase.from('household_entries').select('*').order('date', { ascending: false }).order('created_at', { ascending: false }).limit(500),
        supabase.from('household_invites').select('code, expires_at').maybeSingle(),
      ]);
      setMembers((m.data as Member[]) ?? []);
      setEntries(((e.data as HouseholdEntry[]) ?? []).map((x) => ({ ...x, amount: Number(x.amount) })));
      setInvite((i.data as Invite) ?? null);
    } else {
      setMembers([]);
      setEntries([]);
      setInvite(null);
    }
    setError(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rpc = useCallback(
    async (fn: string, args: Record<string, unknown> = {}) => {
      const { data, error } = await supabase.rpc(fn, args);
      if (error) throw error;
      await load();
      return data as unknown;
    },
    [load],
  );

  return {
    available,
    loading,
    error,
    household,
    members,
    entries,
    invite,
    reload: load,
    create: (name: string, me: string) => rpc('household_create', { hh_name: name, my_name: me }),
    join: (code: string, me: string) => rpc('household_join', { invite: code, my_name: me }),
    makeInvite: () => rpc('household_invite') as Promise<string>,
    leave: () => rpc('household_leave'),
    removeMember: (id: string) => rpc('household_remove', { member: id }),
    async add(row: Omit<HouseholdEntry, 'id' | 'created_at' | 'created_by' | 'household_id'>) {
      if (!household) return;
      const { error } = await supabase.from('household_entries').insert({ ...row, household_id: household.id });
      if (error) throw error;
      await load();
    },
    async removeEntry(id: string) {
      const { error } = await supabase.from('household_entries').delete().eq('id', id);
      if (error) throw error;
      setEntries((list) => list.filter((e) => e.id !== id));
    },
  };
}
