import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { User } from 'firebase/auth'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { auth, firebaseConfigured, googleProvider } from '../lib/firebase'

type AuthValue = {
  user: User | null
  loading: boolean
  configured: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (name: string, email: string, password: string) => Promise<void>
  signInWithGoogle: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
  updateDisplayName: (name: string) => Promise<void>
  signOutUser: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [profileRevision, setProfileRevision] = useState(0)

  useEffect(() => {
    if (!auth) {
      setLoading(false)
      return
    }
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser)
      setLoading(false)
    })
  }, [])

  const value = useMemo<AuthValue>(() => ({
    user,
    loading,
    configured: firebaseConfigured,
    signIn: async (email, password) => {
      if (!auth) throw new Error('Firebase Authentication is not configured yet.')
      await signInWithEmailAndPassword(auth, email, password)
    },
    signUp: async (name, email, password) => {
      if (!auth) throw new Error('Firebase Authentication is not configured yet.')
      const credential = await createUserWithEmailAndPassword(auth, email, password)
      await updateProfile(credential.user, { displayName: name.trim() })
    },
    signInWithGoogle: async () => {
      if (!auth) throw new Error('Firebase Authentication is not configured yet.')
      await signInWithPopup(auth, googleProvider)
    },
    resetPassword: async (email) => {
      if (!auth) throw new Error('Firebase Authentication is not configured yet.')
      await sendPasswordResetEmail(auth, email)
    },
    updateDisplayName: async (name) => {
      if (!user) throw new Error('Sign in again before changing your profile.')
      await updateProfile(user, { displayName: name.trim() })
      setProfileRevision((revision) => revision + 1)
    },
    signOutUser: async () => {
      if (auth) await signOut(auth)
    },
  }), [user, loading, profileRevision])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
