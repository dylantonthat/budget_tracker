import type { SavingsAccount, SavingsSnapshot } from '@/types'

export function balanceForRole(
  snapshot: SavingsSnapshot | null | undefined,
  role: string
): number {
  if (!snapshot?.balances) return 0
  return snapshot.balances.find((b) => b.account?.role === role)?.balance ?? 0
}

export function balanceForAccount(
  snapshot: SavingsSnapshot | null | undefined,
  accountId: string
): number {
  if (!snapshot?.balances) return 0
  return snapshot.balances.find((b) => b.accountId === accountId)?.balance ?? 0
}

export function accountRows(
  snapshot: SavingsSnapshot | null | undefined,
  accounts: SavingsAccount[]
): Array<{ account: SavingsAccount; balance: number }> {
  return accounts.map((account) => ({
    account,
    balance: balanceForAccount(snapshot, account.id),
  }))
}

export function totalCash(
  snapshot: SavingsSnapshot | null | undefined,
  accounts: SavingsAccount[]
): number {
  if (!snapshot?.balances) return 0
  const cashNames = new Set(
    accounts
      .filter((a) => a.role === 'emergency_fund' || a.name.toLowerCase().includes('wells') || a.name.toLowerCase().includes('cash'))
      .map((a) => a.id)
  )
  return snapshot.balances
    .filter((b) => cashNames.has(b.accountId))
    .reduce((sum, b) => sum + b.balance, 0)
}

export function totalInvested(
  snapshot: SavingsSnapshot | null | undefined,
  accounts: SavingsAccount[]
): number {
  if (!snapshot?.balances) return 0
  const equityId = accounts.find((a) => a.role === 'equity')?.id
  return snapshot.balances
    .filter((b) => b.account?.role !== 'emergency_fund' && b.account?.role !== 'equity' && b.accountId !== equityId)
    .reduce((sum, b) => sum + b.balance, 0)
}

export function totalSavings(
  snapshot: SavingsSnapshot | null | undefined
): number {
  if (!snapshot?.balances) return 0
  return snapshot.balances.reduce((sum, b) => sum + b.balance, 0)
}

export function totalInstitutionSavings(
  snapshot: SavingsSnapshot | null | undefined,
  accounts: SavingsAccount[]
): number {
  if (!snapshot?.balances) return 0
  const efId = accounts.find((a) => a.role === 'emergency_fund')?.id
  return snapshot.balances
    .filter((b) => b.accountId !== efId)
    .reduce((sum, b) => sum + b.balance, 0)
}

export function totalFidelity(
  snapshot: SavingsSnapshot | null | undefined,
  accounts: SavingsAccount[]
): number {
  if (!snapshot?.balances) return 0
  const fidelityIds = new Set(
    accounts.filter((a) => a.plaidKey === 'roth_ira' || a.plaidKey === 'k401').map((a) => a.id)
  )
  return snapshot.balances
    .filter((b) => fidelityIds.has(b.accountId))
    .reduce((sum, b) => sum + b.balance, 0)
}

export function balanceByPlaidKey(
  snapshot: SavingsSnapshot | null | undefined,
  accounts: SavingsAccount[],
  plaidKey: string
): number {
  const account = accounts.find((a) => a.plaidKey === plaidKey)
  if (!account) return 0
  return balanceForAccount(snapshot, account.id)
}
