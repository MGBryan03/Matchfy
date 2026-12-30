import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type {
  AppState,
  Application,
  ApplicationStatus,
  Profile,
  Resume,
  UserAccount,
} from "./types";
import { emptyProfile, uid } from "./profile-utils";

const initialState: AppState = {
  account: null,
  profile: emptyProfile,
  resumes: [],
  applications: [],
  savedJobs: [],
};

interface AuthResult {
  ok: boolean;
  error?: string;
  needsConfirm?: boolean;
}

interface AppContextValue {
  state: AppState;
  hydrated: boolean;
  signUp: (data: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
  }) => Promise<AuthResult>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  updatePassword: (password: string) => Promise<AuthResult>;
  resetAccountData: () => Promise<void>;
  updateProfile: (updater: (profile: Profile) => Profile) => void;
  saveResume: (resume: Resume) => void;
  deleteResume: (id: string) => void;
  duplicateResume: (id: string) => Resume | undefined;
  upsertApplication: (application: Application) => Promise<boolean>;
  moveApplication: (id: string, status: ApplicationStatus) => Promise<boolean>;
  reloadData: () => Promise<void>;
  deleteApplication: (id: string) => void;
  toggleSavedJob: (jobId: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function accountFromUser(user: User): UserAccount {
  const meta = (user.user_metadata ?? {}) as { first_name?: string; last_name?: string };
  const fallback = (user.email ?? "").split("@")[0] ?? "";
  return {
    id: user.id,
    firstName: meta.first_name ?? fallback,
    lastName: meta.last_name ?? "",
    email: user.email ?? "",
    password: "",
    createdAt: user.created_at,
  };
}

function profileForAccount(account: UserAccount): Profile {
  return {
    ...emptyProfile,
    personal: {
      ...emptyProfile.personal,
      fullName: `${account.firstName} ${account.lastName}`.trim(),
      email: account.email,
    },
  };
}

function mapAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "E-mail ou senha inválidos.";
  if (m.includes("email not confirmed")) return "Confirme seu e-mail antes de entrar.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "Já existe uma conta com este e-mail. Tente entrar.";
  if (m.includes("weak") || m.includes("pwned") || m.includes("known to be weak"))
    return "Essa senha é muito comum e já apareceu em vazamentos. Escolha uma senha mais forte, com letras, números e símbolos.";
  if (m.includes("password should be") || m.includes("at least"))
    return "A senha é curta demais. Use pelo menos 8 caracteres.";
  if (m.includes("invalid email") || m.includes("unable to validate email"))
    return "E-mail inválido. Confira o endereço digitado.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "Muitas tentativas. Aguarde um instante e tente de novo.";
  return `Não foi possível concluir: ${message}`;
}

function logPersistError(where: string, error: { message: string } | null) {
  if (error) console.error(`[persist:${where}]`, error.message);
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const [hydrated, setHydrated] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  const loadUserData = useCallback(async (account: UserAccount) => {
    const [profileRes, resumesRes, appsRes, savedRes] = await Promise.all([
      supabase.from("profiles").select("data").eq("user_id", account.id).maybeSingle(),
      supabase
        .from("resumes")
        .select("data")
        .eq("user_id", account.id)
        .order("updated_at", { ascending: false }),
      supabase
        .from("applications")
        .select("data")
        .eq("user_id", account.id)
        .order("updated_at", { ascending: false }),
      supabase.from("saved_jobs").select("job_id").eq("user_id", account.id),
    ]);
    const stored = profileRes.data?.data as unknown as Partial<Profile> | undefined;
    setState({
      account,
      profile: stored ? { ...profileForAccount(account), ...stored } : profileForAccount(account),
      resumes: (resumesRes.data ?? []).map((r) => r.data as unknown as Resume),
      applications: (appsRes.data ?? []).map((r) => r.data as unknown as Application),
      savedJobs: (savedRes.data ?? []).map((r) => r.job_id),
    });
    setHydrated(true);
  }, []);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const user = data.session?.user;
      if (user) void loadUserData(accountFromUser(user));
      else setHydrated(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "SIGNED_IN" && session?.user) {
        void loadUserData(accountFromUser(session.user));
      } else if (event === "SIGNED_OUT") {
        setState(initialState);
        setHydrated(true);
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadUserData]);

  const signUp = useCallback<AppContextValue["signUp"]>(async (data) => {
    const { data: result, error } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: { data: { first_name: data.firstName, last_name: data.lastName } },
    });
    if (error) return { ok: false, error: mapAuthError(error.message) };
    if (!result.session || !result.user) {
      return { ok: true, needsConfirm: true };
    }
    const account = accountFromUser(result.user);
    const profile = profileForAccount(account);
    const { error: profileError } = await supabase.from("profiles").upsert({
      user_id: account.id,
      data: profile as unknown as NonNullable<Json>,
      updated_at: new Date().toISOString(),
    });
    logPersistError("signup-profile", profileError);
    setState({ ...initialState, account, profile });
    setHydrated(true);
    return { ok: true };
  }, []);

  const signIn = useCallback<AppContextValue["signIn"]>(
    async (email, password) => {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { ok: false, error: mapAuthError(error.message) };
      if (data.user) await loadUserData(accountFromUser(data.user));
      return { ok: true };
    },
    [loadUserData],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setState(initialState);
  }, []);

  const requestPasswordReset = useCallback<AppContextValue["requestPasswordReset"]>(
    async (email) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) return { ok: false, error: mapAuthError(error.message) };
      return { ok: true };
    },
    [],
  );

  const updatePassword = useCallback<AppContextValue["updatePassword"]>(async (password) => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      return {
        ok: false,
        error: "Link expirado ou inválido. Solicite um novo link de recuperação.",
      };
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { ok: false, error: mapAuthError(error.message) };
    return { ok: true };
  }, []);

  const resetAccountData = useCallback(async () => {
    const account = stateRef.current.account;
    if (!account) return;
    await Promise.all([
      supabase.from("resumes").delete().eq("user_id", account.id),
      supabase.from("applications").delete().eq("user_id", account.id),
      supabase.from("saved_jobs").delete().eq("user_id", account.id),
      supabase.from("profiles").delete().eq("user_id", account.id),
    ]);
    setState((prev) => ({ ...initialState, account, profile: profileForAccount(account) }));
  }, []);

  const persistProfile = useCallback((profile: Profile) => {
    const account = stateRef.current.account;
    if (!account) return;
    void supabase
      .from("profiles")
      .upsert({
        user_id: account.id,
        data: profile as unknown as NonNullable<Json>,
        updated_at: new Date().toISOString(),
      })
      .then(({ error }) => logPersistError("profile", error));
  }, []);

  const updateProfile = useCallback<AppContextValue["updateProfile"]>(
    (updater) => {
      setState((prev) => {
        const profile = updater(prev.profile);
        persistProfile(profile);
        return { ...prev, profile };
      });
    },
    [persistProfile],
  );

  const saveResume = useCallback<AppContextValue["saveResume"]>((resume) => {
    const account = stateRef.current.account;
    setState((prev) => {
      const exists = prev.resumes.some((r) => r.id === resume.id);
      const updated = { ...resume, updatedAt: new Date().toISOString() };
      return {
        ...prev,
        resumes: exists
          ? prev.resumes.map((r) => (r.id === resume.id ? updated : r))
          : [updated, ...prev.resumes],
      };
    });
    if (!account) return;
    const updated = { ...resume, updatedAt: new Date().toISOString() };
    void supabase
      .from("resumes")
      .upsert({
        id: resume.id,
        user_id: account.id,
        data: updated as unknown as NonNullable<Json>,
        updated_at: new Date().toISOString(),
      })
      .then(({ error }) => logPersistError("resume-save", error));
  }, []);

  const deleteResume = useCallback((id: string) => {
    const account = stateRef.current.account;
    setState((prev) => ({ ...prev, resumes: prev.resumes.filter((r) => r.id !== id) }));
    if (!account) return;
    void supabase
      .from("resumes")
      .delete()
      .eq("id", id)
      .eq("user_id", account.id)
      .then(({ error }) => logPersistError("resume-delete", error));
  }, []);

  const duplicateResume = useCallback((id: string) => {
    const original = stateRef.current.resumes.find((r) => r.id === id);
    if (!original) return undefined;
    const copy: Resume = {
      ...original,
      id: uid("resume"),
      name: `${original.name} (cópia)`,
      baseResumeId: original.id,
      status: "Rascunho",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, resumes: [copy, ...prev.resumes] }));
    const account = stateRef.current.account;
    if (account) {
      void supabase
        .from("resumes")
        .upsert({
          id: copy.id,
          user_id: account.id,
          data: copy as unknown as NonNullable<Json>,
          updated_at: new Date().toISOString(),
        })
        .then(({ error }) => logPersistError("resume-duplicate", error));
    }
    return copy;
  }, []);

  const persistApplication = useCallback(async (application: Application) => {
    const account = stateRef.current.account;
    if (!account) return false;
    const { error } = await supabase.from("applications").upsert({
      id: application.id,
      user_id: account.id,
      data: application as unknown as NonNullable<Json>,
      updated_at: new Date().toISOString(),
    });
    logPersistError("application", error);
    return !error;
  }, []);

  const upsertApplication = useCallback<AppContextValue["upsertApplication"]>(
    async (application) => {
      const isNew = !stateRef.current.applications.some((a) => a.id === application.id);
      const snap = application.jobSnapshot;
      if (
        isNew &&
        snap &&
        (snap.isDemo || snap.availabilityStatus === "demo" || snap.source === "seed")
      ) {
        return false; // vaga demo nunca vira candidatura
      }
      if (!(await persistApplication(application))) return false;
      setState((prev) => {
        const exists = prev.applications.some((a) => a.id === application.id);
        return {
          ...prev,
          applications: exists
            ? prev.applications.map((a) => (a.id === application.id ? application : a))
            : [application, ...prev.applications],
        };
      });
      return true;
    },
    [persistApplication],
  );

  const moveApplication = useCallback(
    async (id: string, status: ApplicationStatus) => {
      const updated = stateRef.current.applications.find((a) => a.id === id);
      if (!updated) return false;
      const at = new Date().toISOString();
      const confirming = status === "Currículo enviado" || status === "Candidatado";
      return upsertApplication({
        ...updated,
        status,
        // Mover para "Currículo enviado" é a confirmação manual do usuário;
        // voltar para "Interessado" desfaz a afirmação de envio.
        submissionState:
          status === "Interessado" || status === "Interesse"
            ? "saved"
            : confirming
              ? updated.submissionState === "internal"
                ? "internal"
                : "confirmed_manual"
              : (updated.submissionState ?? "confirmed_manual"),
        submissionConfirmedAt: confirming
          ? (updated.submissionConfirmedAt ?? at)
          : updated.submissionConfirmedAt,
        appliedAt: confirming && !updated.appliedAt ? at : updated.appliedAt,
        history: [...(updated.history ?? []), { status, at }],
      });
    },
    [upsertApplication],
  );

  const deleteApplication = useCallback((id: string) => {
    const account = stateRef.current.account;
    setState((prev) => ({
      ...prev,
      applications: prev.applications.filter((a) => a.id !== id),
    }));
    if (!account) return;
    void supabase
      .from("applications")
      .delete()
      .eq("id", id)
      .eq("user_id", account.id)
      .then(({ error }) => logPersistError("application-delete", error));
  }, []);

  const toggleSavedJob = useCallback((jobId: string) => {
    const account = stateRef.current.account;
    const wasSaved = stateRef.current.savedJobs.includes(jobId);
    setState((prev) => ({
      ...prev,
      savedJobs: wasSaved ? prev.savedJobs.filter((j) => j !== jobId) : [jobId, ...prev.savedJobs],
    }));
    if (!account) return;
    const op = wasSaved
      ? supabase.from("saved_jobs").delete().eq("user_id", account.id).eq("job_id", jobId)
      : supabase.from("saved_jobs").insert({ user_id: account.id, job_id: jobId });
    void op.then(({ error }) => logPersistError("saved-job", error));
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      hydrated,
      reloadData: async () => {
        const account = stateRef.current.account;
        if (account) await loadUserData(account);
      },
      signUp,
      signIn,
      signOut,
      requestPasswordReset,
      updatePassword,
      resetAccountData,
      updateProfile,
      saveResume,
      deleteResume,
      duplicateResume,
      upsertApplication,
      moveApplication,
      deleteApplication,
      toggleSavedJob,
    }),
    [
      state,
      hydrated,
      loadUserData,
      signUp,
      signIn,
      signOut,
      requestPasswordReset,
      updatePassword,
      resetAccountData,
      updateProfile,
      saveResume,
      deleteResume,
      duplicateResume,
      upsertApplication,
      moveApplication,
      deleteApplication,
      toggleSavedJob,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp deve ser usado dentro de AppProvider");
  return ctx;
}
