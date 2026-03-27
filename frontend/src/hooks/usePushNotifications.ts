// src/hooks/usePushNotifications.ts
import { useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { Notification as SRNotification } from "../lib/supabase";

interface UsePushOptions {
  userId?: string;
  onNotification?: (n: SRNotification) => void;
}

export function usePushNotifications({ userId, onNotification }: UsePushOptions = {}) {
  // Registar service worker e guardar push token
  const registerPush = useCallback(async () => {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) return;

    const permission = await Notification.requestPermission();
    if (permission !== "granted") return;

    try {
      const reg = await navigator.serviceWorker.ready;

      // Obter PushSubscription (para web-push real)
      // const sub = await reg.pushManager.subscribe({
      //   userVisibleOnly: true,
      //   applicationServerKey: import.meta.env.VITE_VAPID_PUBLIC_KEY,
      // });
      // const tokenStr = JSON.stringify(sub);

      // Por agora, usar um token simulado
      const tokenStr = `sw-token-${userId ?? "anon"}-${Date.now()}`;
      console.log("[Push] Token registado:", tokenStr);

      if (userId) {
        await supabase
          .from("profiles")
          .update({ push_token: tokenStr, push_enabled: true })
          .eq("user_id", userId);
      }

      return tokenStr;
    } catch (err) {
      console.error("[Push] Erro ao registar:", err);
    }
  }, [userId]);

  // Canal Supabase Realtime para notificações
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const n = payload.new as SRNotification;
          onNotification?.(n);

          // Mostrar notificação nativa (se PWA em background)
          if (Notification.permission === "granted") {
            new Notification(n.title, {
              body: n.body,
              icon: "/icons/icon-192x192.png",
              tag: String(n.id),
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, onNotification]);

  return { registerPush };
}
