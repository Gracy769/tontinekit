import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Locale = 'en' | 'fr'
const english: Record<string, string> = {
  'nav.overview': 'Overview', 'nav.circles': 'My circles', 'nav.activity': 'Activity', 'nav.analytics': 'Analytics', 'nav.reports': 'Reports', 'nav.cycles': 'Cycles & reminders', 'nav.memberships': 'My memberships', 'nav.audit': 'Circle history', 'nav.import': 'Import ledger', 'nav.rules': 'Rules & fairness', 'nav.signet': 'Signet payments', 'nav.account': 'Account', 'nav.help': 'Help center',
  workspace: 'WORKSPACE', account: 'ACCOUNT', refresh: 'Refresh', loading: 'Loading…', copied: 'Copied', print: 'Print',
  'cycles.title': 'Cycle planner', 'cycles.subtitle': 'Due dates, contributions, and member confirmations.', 'cycles.target': 'Planned pool', 'cycles.due': 'Due date', 'cycles.payout': 'Planned payout', 'cycles.paid': 'Member-confirmed', 'cycles.recorded': 'Entered · awaiting confirmation', 'cycles.pending': 'Pending', 'cycles.late': 'Late', 'cycles.record': 'Record contribution', 'cycles.confirm': 'Confirm my contribution',
  'invite.title': 'Join a circle', 'invite.signin': 'Sign in or create an account to join this circle.', 'invite.accept': 'Accept invitation', 'invite.expired': 'This invitation is invalid or expired.',
  'membership.title': 'My memberships', 'membership.subtitle': 'Follow due dates and confirm your contribution records.', 'receipt.disclaimer': 'This receipt documents an entry. It does not prove bank or mobile settlement.', 'receipt.confirmed': 'Member-confirmed', 'receipt.recorded': 'Organizer-entered',
  'reminder.copy': 'Copy reminder', 'reminder.calendar': 'Add to calendar', 'reminder.ready': 'Reminder copied. You can paste it into a message.', 'language': 'English',
  'audit.title': 'Circle history', 'audit.subtitle': 'Entries and corrections remain visible.', 'members.invite': 'Invite', 'members.joined': 'Account linked', 'members.invited': 'Copy invitation link', 'members.none': 'No members yet.',
  'offline.saved': 'Draft saved on this device. It will sync when your connection returns.', 'offline.pending': 'Drafts waiting to sync', 'offline.synced': 'Draft synced.', 'import.title': 'Import ledger', 'import.preview': 'Preview file', 'import.confirm': 'Import valid rows', 'import.invalid': 'This row has an invalid member or amount.',
}
const french: Record<string, string> = {
  'nav.overview': 'Vue d’ensemble', 'nav.circles': 'Mes tontines', 'nav.activity': 'Activité', 'nav.analytics': 'Analyses', 'nav.reports': 'Rapports', 'nav.cycles': 'Cycles et rappels', 'nav.memberships': 'Mes cercles', 'nav.audit': 'Historique', 'nav.import': 'Importer un registre', 'nav.rules': 'Règles et équité', 'nav.signet': 'Paiements Signet', 'nav.account': 'Compte', 'nav.help': 'Centre d’aide',
  'workspace': 'ESPACE DE TRAVAIL', 'account': 'COMPTE', 'today': 'aujourd’hui', 'save': 'Enregistrer', 'cancel': 'Annuler', 'loading': 'Chargement…', 'refresh': 'Actualiser', 'create': 'Créer', 'copy': 'Copier', 'copied': 'Copié', 'download': 'Télécharger', 'print': 'Imprimer',
  'cycles.title': 'Suivi des cycles', 'cycles.subtitle': 'Échéances, paiements et confirmations pour chaque membre.', 'cycles.target': 'Cagnotte prévue', 'cycles.due': 'Échéance', 'cycles.payout': 'Tour prévu', 'cycles.paid': 'Confirmé par le membre', 'cycles.recorded': 'Saisi, à confirmer', 'cycles.pending': 'En attente', 'cycles.late': 'En retard', 'cycles.record': 'Saisir une contribution', 'cycles.confirm': 'Confirmer ma contribution',
  'invite.title': 'Rejoindre un cercle', 'invite.signin': 'Connectez-vous ou créez un compte pour rejoindre ce cercle.', 'invite.accept': 'Accepter l’invitation', 'invite.expired': 'Cette invitation est invalide ou expirée.',
  'membership.title': 'Mes cercles', 'membership.subtitle': 'Suivez vos échéances et confirmez vos contributions.', 'receipt.disclaimer': 'Ce reçu documente une saisie. Il ne prouve pas le règlement bancaire ou mobile.', 'receipt.confirmed': 'Confirmé par le membre', 'receipt.recorded': 'Saisi par l’organisateur',
  'reminder.copy': 'Copier le rappel', 'reminder.calendar': 'Ajouter au calendrier', 'reminder.ready': 'Rappel copié. Vous pouvez le coller dans votre message.', 'language': 'Français',
  'audit.title': 'Historique du cercle', 'audit.subtitle': 'Les saisies et corrections restent visibles.', 'members.invite': 'Inviter', 'members.joined': 'Compte associé', 'members.invited': 'Copier le lien d’invitation', 'members.none': 'Aucun membre pour le moment.',
  'offline.saved': 'Brouillon enregistré sur cet appareil. Il sera synchronisé dès le retour de la connexion.', 'offline.pending': 'Brouillons en attente de synchronisation', 'offline.synced': 'Brouillon synchronisé.', 'import.title': 'Importer un registre', 'import.preview': 'Prévisualiser le fichier', 'import.confirm': 'Importer les lignes valides', 'import.invalid': 'La ligne contient un nom ou un montant non valide.',
}
type I18n = { locale: Locale; setLocale: (locale: Locale) => void; t: (key: string) => string }
const Context = createContext<I18n | null>(null)
export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => localStorage.getItem('tontinekit.locale') === 'fr' ? 'fr' : 'en')
  const setLocale = (next: Locale) => { localStorage.setItem('tontinekit.locale', next); setLocaleState(next) }
  useEffect(() => { document.documentElement.lang = locale }, [locale])
  const value = useMemo(() => ({ locale, setLocale, t: (key: string) => locale === 'fr' ? french[key] ?? english[key] ?? key : english[key] ?? key }), [locale])
  return <Context.Provider value={value}>{children}</Context.Provider>
}
export function useI18n() { const value = useContext(Context); if (!value) throw new Error('useI18n must be used inside I18nProvider'); return value }
