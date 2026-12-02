"use client";

/**
 * Autosave optimiste avec gestion de conflit.
 *
 * Comportement attendu d'un outil professionnel : l'utilisateur ne sauvegarde
 * jamais, et ne perd jamais rien. Trois règles en découlent :
 *
 *  1. On ne sauvegarde pas à chaque frappe (2,5 s d'inactivité, ou 10 s max de
 *     travail continu). Un POST par caractère tue le serveur et la connexion.
 *  2. Une sauvegarde en vol ne bloque pas la suivante : le payload le plus
 *     récent gagne, les intermédiaires sont annulés (AbortController).
 *  3. Un 409 (révision obsolète) n'écrase pas le travail serveur : on remonte
 *     le conflit à l'UI qui propose de recharger ou de forcer.
 */

import { useCallback, useEffect, useRef, useState } from "react";

export type AutosaveState = "idle" | "dirty" | "saving" | "saved" | "conflict" | "error";

export interface AutosaveResult {
  /** Nouvelle révision serveur, à réutiliser pour le prochain envoi. */
  readonly revision: number;
}

export interface UseAutosaveOptions<TPayload> {
  /** Révision initiale chargée depuis le serveur. */
  initialRevision: number;
  save: (payload: TPayload, signal: AbortSignal) => Promise<AutosaveResult>;
  /** Délai d'inactivité avant écriture. */
  delayMs?: number;
  /** Écriture forcée même si l'utilisateur n'arrête pas de taper. */
  maxWaitMs?: number;
  onConflict?: (error: unknown) => void;
  onError?: (error: unknown) => void;
}

export interface AutosaveController<TPayload> {
  readonly state: AutosaveState;
  readonly lastSavedAt: number | null;
  readonly error: unknown;
  /** À appeler à chaque mutation du document. */
  schedule: (payload: TPayload) => void;
  /** Écriture immédiate (Ctrl+S, changement de page, fermeture). */
  flush: () => Promise<void>;
  /** Après un conflit résolu : on repart de la révision serveur. */
  acceptRevision: (revision: number) => void;
}

interface PendingWrite<TPayload> {
  payload: TPayload;
  revision: number;
}

export function useAutosave<TPayload>({
  initialRevision,
  save,
  delayMs = 2_500,
  maxWaitMs = 10_000,
  onConflict,
  onError,
}: UseAutosaveOptions<TPayload>): AutosaveController<TPayload> {
  const [state, setState] = useState<AutosaveState>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [error, setError] = useState<unknown>(null);

  const revisionRef = useRef(initialRevision);
  const pendingRef = useRef<PendingWrite<TPayload> | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flightRef = useRef<AbortController | null>(null);
  const firstDirtyAtRef = useRef<number | null>(null);
  const saveRef = useRef(save);
  const mountedRef = useRef(true);

  // `save` change à chaque rendu du parent (closure) : on la garde en ref pour
  // ne pas recréer les timers, sinon le debounce ne se déclenche jamais.
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const write = useCallback(async () => {
    const pending = pendingRef.current;
    if (!pending) return;

    pendingRef.current = null;
    firstDirtyAtRef.current = null;

    // Annule l'écriture précédente : elle est déjà obsolète.
    flightRef.current?.abort();
    const controller = new AbortController();
    flightRef.current = controller;

    if (mountedRef.current) setState("saving");

    try {
      const result = await saveRef.current(pending.payload, controller.signal);
      if (controller.signal.aborted) return;
      revisionRef.current = result.revision;
      if (mountedRef.current) {
        setState(pendingRef.current ? "dirty" : "saved");
        setLastSavedAt(Date.now());
        setError(null);
      }
      // Une mutation est arrivée pendant l'écriture : on repart aussitôt.
      if (pendingRef.current) void write();
    } catch (caught) {
      if (controller.signal.aborted) return;
      const status = (caught as { status?: number } | null)?.status;
      if (status === 409) {
        if (mountedRef.current) setState("conflict");
        onConflict?.(caught);
      } else {
        if (mountedRef.current) {
          setState("error");
          setError(caught);
        }
        onError?.(caught);
      }
    } finally {
      if (flightRef.current === controller) flightRef.current = null;
    }
  }, [onConflict, onError]);

  const schedule = useCallback(
    (payload: TPayload) => {
      pendingRef.current = { payload, revision: revisionRef.current };
      if (mountedRef.current) setState("dirty");

      const now = Date.now();
      if (firstDirtyAtRef.current === null) firstDirtyAtRef.current = now;

      if (timerRef.current) clearTimeout(timerRef.current);
      const elapsed = now - (firstDirtyAtRef.current ?? now);
      const wait = Math.max(0, Math.min(delayMs, maxWaitMs - elapsed));

      timerRef.current = setTimeout(() => {
        void write();
      }, wait);
    },
    [delayMs, maxWaitMs, write],
  );

  const flush = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    await write();
  }, [write]);

  const acceptRevision = useCallback((revision: number) => {
    revisionRef.current = revision;
    pendingRef.current = null;
    if (mountedRef.current) setState("idle");
  }, []);

  // Fermeture d'onglet : on tente une dernière écriture. `keepalive` n'est pas
  // exposé par le callback `save`, donc on force une écriture synchrone au
  // `visibilitychange` (le seul événement fiable sur mobile).
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden" && pendingRef.current) {
        void write();
      }
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (pendingRef.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [write]);

  return { state, lastSavedAt, error, schedule, flush, acceptRevision };
}
