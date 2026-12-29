"use client";

import { useEffect, useRef, useState } from "react";
import { BellRing } from "lucide-react";
import { useFan } from "./FanProvider";

async function sync(subscription: PushSubscription, alerts: string[]) {
  const response = await fetch("/api/om/push", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subscription, alerts }), keepalive: true, signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("sync");
}

async function policy(alerts: string[]) {
  const cache = await caches.open("om-push-policy");
  await cache.put("/__om_alerts", Response.json(alerts));
}

let pending = Promise.resolve();
export function PushSettings() {
  const { prefs, save, persistent } = useFan();
  const [publicKey, setKey] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [supported, setSupported] = useState(true);
  const [local, setLocal] = useState(false);
  const synced = useRef<string | null>(null);
  const enabled = !!prefs.push;
  const selected = prefs.hidden ? "" : Object.keys(prefs.alerts).filter(key =>
    prefs.alerts[key as keyof typeof prefs.alerts]).join(",");

  useEffect(() => {
    const refresh = async () => {
      if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window && "caches" in window)) {
        setSupported(false);
        return;
      }
      setLocal(Notification.permission === "granted");
      try {
        const response = await fetch("/api/om/push", { cache: "no-store" });
        setKey((await response.json()).publicKey || "");
      } catch { setKey(""); }
    };
    void refresh();
    window.addEventListener("online", refresh);
    return () => window.removeEventListener("online", refresh);
  }, []);

  useEffect(() => {
    if (!enabled) { synced.current = null; return; }
    let active = true;
    const update = () => {
      const alerts = selected ? selected.split(",") : [];
      pending = pending.then(async () => {
        if (!active) return;
        await policy(alerts);
        const registration = await navigator.serviceWorker.getRegistration();
        if (!alerts.length) (await registration?.getNotifications())?.forEach(n => n.close());
        const sub = await registration?.pushManager.getSubscription();
        if (!sub || Notification.permission !== "granted") {
          if (active) setInfo("Abonnement expiré ou permission retirée. Désactivez puis réactivez les notifications.");
          return;
        }
        await sync(sub, alerts);
        synced.current = selected;
        if (active) setInfo(alerts.length ? "Abonnement actif sur cet appareil." : "Envois suspendus.");
      }).catch(() => {
        if (active) setInfo("Synchronisation indisponible. Vérifiez la connexion et rouvrez Mon OM.");
      });
    };
    if (synced.current !== selected) update();
    window.addEventListener("online", update);
    return () => { active = false; window.removeEventListener("online", update); };
  }, [enabled, selected]);

  async function foreground() {
    try {
      const allowed = await Notification.requestPermission() === "granted";
      setLocal(allowed);
      setInfo(allowed ? "Notifications autorisées quand l’application est ouverte." : "Autorisez les notifications dans votre navigateur.");
    } catch { setInfo("Les alertes restent visibles dans l’application."); }
  }

  async function toggle() {
    setBusy(true);
    setInfo("");
    try {
      if (enabled) {
        await pending;
        await policy([]);
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          await sync(sub, []).catch(() => undefined);
          if (!await sub.unsubscribe()) throw new Error("unsubscribe");
        }
        save({ ...prefs, push: false });
        setInfo("Notifications en arrière-plan désactivées.");
      } else {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") return setInfo("Autorisez les notifications dans les réglages du navigateur.");
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg?.active) return setInfo("Rechargez la page pour terminer l’installation.");
        const current = await reg.pushManager.getSubscription();
        const sub = current ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
        try {
          await policy(selected.split(","));
          await sync(sub, selected.split(","));
        } catch (error) {
          if (!current) await sub.unsubscribe();
          throw error;
        }
        synced.current = selected;
        save({ ...prefs, push: true });
        setInfo("Abonnement actif sur cet appareil.");
      }
    } catch { setInfo("Modification impossible. Vérifiez votre connexion puis réessayez."); }
    finally { setBusy(false); }
  }

  return <div className="mt-3 rounded-xl bg-[var(--surface-elevated)] p-4 text-xs leading-relaxed">
    <h3 className="flex items-center gap-2 text-sm font-bold"><BellRing size={16}/> Application fermée</h3>
    <p className="mt-2 text-[var(--text-muted)]">
      {!supported ? "Fonction indisponible ici. Sur iPhone ou iPad, utilisez l’app ajoutée à l’écran d’accueil (iOS 16.4 ou plus récent)." :
        !publicKey || !persistent ? "Service indisponible. Les alertes restent disponibles dans l’application ouverte." :
        "Pour la saison en cours, l’abonnement et les alertes choisies sont conservés sur le serveur pendant 90 jours après synchronisation."}
    </p>
    {(enabled || (publicKey && supported && persistent)) &&
      <button disabled={busy || (!enabled && !selected)} className="fan-action mt-3 disabled:opacity-60" onClick={toggle}>
        {busy ? "Un instant…" : enabled ? "Désactiver les notifications" : "Activer les notifications"}
      </button>}
    {!enabled && !publicKey && supported && !local && selected && <button className="mt-2 min-h-11 text-left font-semibold text-[var(--accent-bright)]" onClick={foreground}>
      Autoriser les notifications en premier plan
    </button>}
    {info && <p role="status" className="mt-2">{info}</p>}
  </div>;
}
